import { ActivityIndicator, RefreshControl, View } from "react-native";
import { Text } from "@/components/Text";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Pressable } from "@/components/Pressable";
import { useReverseChronologicalUnwatchedEpisodesWithPodcastInfo } from "@/db/hooks/episodes";
import { memo, useCallback, useState } from "react";
import { FlashList, ListRenderItemInfo } from "@shopify/flash-list";
import TrackPlayer from "react-native-track-player";
import {
  convertItemsToTracks,
  convertItunesDuraitonToSeconds,
} from "@/services/audio/convertEpisodesToTracks";
import { Image } from "@/components/Image";
import { stripHtml } from "@/utils/html";
import ProgressBar from "@/components/ProgressBar";
import DownloadButton from "@/components/DownloadButton";
import { RefreshButton } from "@/components/RefreshButton";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { dismissEpisode, markEpisodeAsListened } from "@/services/audio/progressHandlers";
import { useRefresh } from "@/hooks/useRefresh";

type EpisodeWithPodcast = ReturnType<
  typeof useReverseChronologicalUnwatchedEpisodesWithPodcastInfo
>["data"][number];

type QueueItemProps = {
  item: EpisodeWithPodcast;
  onPress: () => void;
  onMarkListened: () => void;
  onDismiss: () => void;
};

const QueueEpisodeItem = memo(function QueueEpisodeItem({ item, onPress, onMarkListened, onDismiss }: QueueItemProps) {
  return (
    <Pressable onPress={onPress} className="bg-slate-800 rounded-xl p-2">
      <View className="flex-row">
        <Image
          source={item.podcasts?.artworkUrl600 ?? ""}
          className="w-12 h-12 rounded-xl self-center"
          contentFit="cover"
        />
        <View className="flex-1 ml-2">
          <Text type="title" className="p-0 text-md flex-1 ml-2" numberOfLines={2}>
            {item.episodes.title}
          </Text>
          <Text type="subtitle" className="p-0 text-sm flex-1 ml-2 opacity-80" numberOfLines={2}>
            {new Date(item.episodes.created ?? 0).toLocaleDateString()}
          </Text>
        </View>
      </View>
      <Text type="title" className="pt-1 text-sm opacity-80" numberOfLines={2}>
        {item.podcasts?.artistName}
      </Text>
      <Text type="title" className="pt-1 text-sm" numberOfLines={2}>
        {stripHtml(item.episodes.description ?? "<div></div>")}
      </Text>
      <View className="flex-row items-center pb-2">
        <DownloadButton
          id={item.episodes.id}
          uri={item.episodes.enclosures?.[0]?.url ?? ""}
        />
        <View className="flex-1" />
        <Pressable onPress={onDismiss} hitSlop={8} className="mr-3">
          <TabBarIcon name="close-circle-outline" color="#9ca3af" size={28} />
        </Pressable>
        <Pressable onPress={onMarkListened} hitSlop={8}>
          <TabBarIcon name="checkmark-circle-outline" color="#22c55e" size={28} />
        </Pressable>
      </View>
      {!!item.episodes.progress && (
        <ProgressBar
          progress={item.episodes.progress}
          duration={convertItunesDuraitonToSeconds(item.episodes.itunes_duration ?? "00")}
        />
      )}
    </Pressable>
  );
});

const Separator = () => <View className="h-2" />;

export default function QueueScreen() {
  const [episodeLimit, setEpisodeLimit] = useState(25);
  const { data: episodes, updatedAt } =
    useReverseChronologicalUnwatchedEpisodesWithPodcastInfo(episodeLimit);
  const loading = updatedAt === undefined;
  const { top } = useSafeAreaInsets();
  const { refresh, status } = useRefresh();

  const onPressItem = useCallback(
    async (index: number) => {
      const episodesSlice = episodes.slice(index);
      const tracks = convertItemsToTracks(episodesSlice);
      await TrackPlayer.reset();
      await TrackPlayer.add(tracks);
      const firstEpisode = episodesSlice[0];
      if (firstEpisode.episodes.progress) {
        await TrackPlayer.seekTo(firstEpisode.episodes.progress);
      }
      await TrackPlayer.play();
    },
    [episodes],
  );

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<EpisodeWithPodcast>) => (
      <QueueEpisodeItem
        item={item}
        onPress={() => onPressItem(index)}
        onMarkListened={() => markEpisodeAsListened(item.episodes.episodeId ?? "")}
        onDismiss={() => dismissEpisode(item.episodes.id)}
      />
    ),
    [onPressItem],
  );

  return (
    <View className={`flex-1 bg-slate-950`} style={{ paddingTop: top }}>
      <FlashList
        contentContainerStyle={{ paddingHorizontal: 7 }}
        data={episodes}
        keyExtractor={(item) => item.episodes.episodeId ?? String(item.episodes.id)}
        renderItem={renderItem}
        refreshControl={
          <RefreshControl
            refreshing={status !== "idle"}
            onRefresh={() => refresh()}
            tintColor="#fff"
          />
        }
        ListHeaderComponent={
          <>
            <View className="flex-row items-center justify-center">
              <Text type="title">Your Queue</Text>
            </View>
            <RefreshButton />
          </>
        }
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={() =>
          loading ? (
            <ActivityIndicator className="mt-8" color="white" />
          ) : (
            <View className="items-center mt-12 px-8 gap-4">
              <Text type="title" className="text-center">
                Your queue is empty
              </Text>
              <Text className="text-center text-gray-400">
                Episodes you haven't listened to will appear here. Tap Refresh
                to check for new episodes.
              </Text>
            </View>
          )
        }
        ListFooterComponent={() =>
          episodes.length === episodeLimit ? (
            <Pressable
              className="items-center py-4 mb-52"
              onPress={() => setEpisodeLimit((l) => l + 25)}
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
