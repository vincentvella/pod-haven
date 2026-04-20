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
import { getId } from "@/utils/getId";

type Episode = typeof episodesTable.$inferSelect;

type EpisodeItemProps = {
  item: Episode;
  onPress: (id: number) => void;
  onAddToQueue: (id: number) => void;
};

const EpisodeItem = memo(function EpisodeItem({ item, onPress, onAddToQueue }: EpisodeItemProps) {
  const description = stripHtml(item.description ?? "<div></div>");
  const dateStr = new Date(item.created ?? 0).toLocaleDateString();
  const duration = item.itunes_duration ?? "";

  return (
    <Pressable
      onPress={() => onPress(item.id)}
      className="bg-slate-800 rounded-2xl overflow-hidden"
    >
      <View className="p-4">
        <Text type="title" numberOfLines={2}>
          {item.title}
        </Text>
        <Text type="subtitle" className="mt-1" numberOfLines={1}>
          {dateStr}{duration ? ` · ${duration}` : ""}
        </Text>
        {!!description && (
          <Text type="body" className="mt-2" numberOfLines={2}>
            {description}
          </Text>
        )}
        <View className="flex-row items-center mt-3 gap-1">
          <Pressable onPress={() => onAddToQueue(item.id)} hitSlop={8}>
            <TabBarIcon name="add-circle-outline" color="#9ca3af" size={26} />
          </Pressable>
          <DownloadButton uri={item.enclosures?.[0]?.url ?? ""} id={item.id} />
          <View className="flex-1" />
          <Pressable onPress={() => onPress(item.id)} hitSlop={8}>
            <TabBarIcon name="play-circle-sharp" color="#22c55e" size={32} />
          </Pressable>
        </View>
      </View>
      {!!item.progress && (
        <ProgressBar
          progress={item.progress}
          duration={convertItunesDuraitonToSeconds(item.itunes_duration ?? "00")}
        />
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
        headerTitleStyle: { fontSize: 14, color: "#fff" },
        headerRight: () => (
          <Link href={`/podcast/${getId(id)}/settings`}>
            <TabBarIcon name="ellipsis-horizontal" color="#9ca3af" size={22} />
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
        contentContainerStyle={{ paddingHorizontal: 12 }}
        ItemSeparatorComponent={() => <View className="h-3" />}
        ListHeaderComponent={
          <View className="items-center py-6 gap-3">
            <Image
              source={{ uri: podcast.artworkUrl600 ?? "" }}
              className="w-36 h-36 rounded-2xl"
            />
            <View className="items-center gap-1">
              <Text type="heading" className="text-center" numberOfLines={2}>
                {podcast.collectionName}
              </Text>
              <Text type="subtitle" numberOfLines={1}>
                {podcast.artistName}
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={() =>
          episodesLoading ? (
            <ActivityIndicator className="mt-8" color="white" />
          ) : (
            <View className="items-center mt-12 px-8">
              <Text type="subtitle" className="text-center">No episodes found</Text>
            </View>
          )
        }
        ListFooterComponent={() =>
          episodes.length === episodeLimit ? (
            <Pressable
              className="items-center py-6"
              onPress={() => setEpisodeLimit((l) => l + 50)}
            >
              <Text className="text-green-500">Load more</Text>
            </Pressable>
          ) : (
            <View className="h-32" />
          )
        }
      />
    </View>
  );
}
