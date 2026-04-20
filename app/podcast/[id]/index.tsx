import DownloadButton from "@/components/DownloadButton";
import { Pressable } from "@/components/Pressable";
import ProgressBar from "@/components/ProgressBar";
import { Text } from "@/components/Text";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { db } from "@/db/db";
import { useEpisodes } from "@/db/hooks/episodes";
import { episodes as episodesTable, podcasts } from "@/db/schema";
import {
  convertItemsToTracks,
  convertItunesDuraitonToSeconds,
} from "@/services/audio/convertEpisodesToTracks";
import { stripHtml } from "@/utils/html";
import { FlashList, ListRenderItemInfo } from "@shopify/flash-list";
import { eq } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { Link, useGlobalSearchParams, useNavigation } from "expo-router";
import { memo, useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, View } from "react-native";
import TrackPlayer from "react-native-track-player";

type Episode = typeof episodesTable.$inferSelect;

function getId(id: string | string[] | undefined): number {
  if (!id) return 0;
  if (typeof id === "string") return parseInt(id);
  return parseInt(id[0] ?? "0");
}

type EpisodeItemProps = {
  item: Episode;
  onPress: (id: number) => void;
  onAddToQueue: (id: number) => void;
};

const EpisodeItem = memo(function EpisodeItem({ item, onPress, onAddToQueue }: EpisodeItemProps) {
  const convertedDescription = stripHtml(item.description ?? "<div></div>");
  return (
    <Pressable
      onPress={() => onPress(item.id)}
      className="bg-slate-800 rounded-xl m-2"
    >
      <View className="px-2">
        <View className="flex-1 ml-2">
          <Text type="title" className="text-xl py-1" numberOfLines={2}>
            {item.title}
          </Text>
        </View>
        <Text type="body" className="text-gray-500 text-sm px-2" numberOfLines={2}>
          {convertedDescription}
        </Text>
        <Text className="px-2">
          {new Date(item.created ?? 0).toLocaleDateString()} -{" "}
          {item.itunes_duration}
        </Text>
        <View className="flex-row items-center pb-2">
          <Pressable onPress={() => onAddToQueue(item.id)}>
            <TabBarIcon
              name="add-circle"
              color="white"
              style={{ alignSelf: "center" }}
              size={30}
            />
          </Pressable>
          <DownloadButton uri={item.enclosures?.[0]?.url ?? ""} id={item.id} />
          <View className="flex-1" />
          <Pressable onPress={() => onPress(item.id)}>
            <TabBarIcon
              name="play-circle-sharp"
              color="white"
              style={{ alignSelf: "center" }}
              size={30}
            />
          </Pressable>
        </View>
      </View>
      {!!item.progress ? (
        <ProgressBar
          progress={item.progress}
          duration={convertItunesDuraitonToSeconds(item.itunes_duration ?? "00")}
        />
      ) : (
        <View className="h-2" />
      )}
    </Pressable>
  );
});

const keyExtractor = (item: Episode) => item.episodeId ?? String(item.id);

export default function Podcast() {
  const navigation = useNavigation();
  const { id } = useGlobalSearchParams();
  const [episodeLimit, setEpisodeLimit] = useState(50);
  const { data: episodes, updatedAt } = useEpisodes(getId(id), episodeLimit);
  const episodesLoading = updatedAt === undefined;
  const { data: podcastData } = useLiveQuery(
    db.select().from(podcasts).where(eq(podcasts.id, getId(id))),
  );
  const podcast = podcastData[0];

  useEffect(() => {
    if (podcast) {
      navigation.setOptions({
        title: podcast.collectionName,
        headerTitleStyle: { fontSize: 14 },
        headerRight: () => (
          <Link href={`/podcast/${getId(id)}/settings`}>
            <TabBarIcon
              name="settings"
              color="white"
              style={{ alignSelf: "center" }}
            />
          </Link>
        ),
        headerLeft: () => null,
      });
    }
  }, [podcast]);

  const getTrackForEpisode = useCallback(
    async (episodeId: number) => {
      const episode = episodes.find((e) => e.id === episodeId);
      if (!episode) return null;
      const [pod] = await db
        .select()
        .from(podcasts)
        .where(eq(podcasts.id, episode.podcastId ?? -1));
      if (!pod) return null;
      const tracks = convertItemsToTracks([{ episodes: episode, podcasts: pod }]);
      return { tracks, episode };
    },
    [episodes],
  );

  const onPressItem = useCallback(
    async (episodeId: number) => {
      const result = await getTrackForEpisode(episodeId);
      if (!result) return;
      await TrackPlayer.reset();
      await TrackPlayer.add(result.tracks);
      if (result.episode.progress) {
        await TrackPlayer.seekTo(result.episode.progress);
      }
      await TrackPlayer.play();
    },
    [getTrackForEpisode],
  );

  const onAddToQueue = useCallback(
    async (episodeId: number) => {
      const result = await getTrackForEpisode(episodeId);
      if (!result) return;
      await TrackPlayer.add(result.tracks);
    },
    [getTrackForEpisode],
  );

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Episode>) => (
      <EpisodeItem item={item} onPress={onPressItem} onAddToQueue={onAddToQueue} />
    ),
    [onPressItem, onAddToQueue],
  );

  if (!podcast) return null;

  return (
    <View className="flex-1 bg-slate-950">
      <FlashList
        keyExtractor={keyExtractor}
        data={episodes}
        renderItem={renderItem}
        ListHeaderComponent={
          <View className="bg-gray-950 p-4">
            <Image
              source={{ uri: podcast.artworkUrl600 ?? "" }}
              className="w-40 h-40 self-center"
            />
            <Text type="title" className="self-center">
              {podcast.collectionName}
            </Text>
            <Text type="subtitle">{podcast.artistName}</Text>
          </View>
        }
        ListEmptyComponent={() =>
          episodesLoading ? (
            <ActivityIndicator className="mt-8" color="white" />
          ) : (
            <View className="items-center mt-12 px-8">
              <Text className="text-center text-gray-400">No episodes found</Text>
            </View>
          )
        }
        ListFooterComponent={() =>
          episodes.length === episodeLimit ? (
            <Pressable
              className="items-center py-4 mb-52"
              onPress={() => setEpisodeLimit((l) => l + 50)}
            >
              <Text className="text-green-500">Load more</Text>
            </Pressable>
          ) : (
            <View className="h-52" />
          )
        }
      />
    </View>
  );
}
