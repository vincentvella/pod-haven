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

const QueueEpisodeItem = memo(function QueueEpisodeItem({
  item,
  onPress,
  onMarkListened,
  onDismiss,
}: QueueItemProps) {
  const description = stripHtml(item.episodes.description ?? "<div></div>");
  return (
    <Pressable onPress={onPress} className="bg-slate-800 rounded-2xl overflow-hidden">
      <View className="p-4">
        <View className="flex-row gap-3">
          <Image
            source={item.podcasts?.artworkUrl600 ?? ""}
            className="w-14 h-14 rounded-xl"
            contentFit="cover"
          />
          <View className="flex-1 justify-center">
            <Text type="title" numberOfLines={2}>
              {item.episodes.title}
            </Text>
            <Text type="subtitle" className="mt-0.5" numberOfLines={1}>
              {item.podcasts?.artistName}
            </Text>
          </View>
        </View>

        {!!description && (
          <Text type="body" className="mt-3" numberOfLines={2}>
            {description}
          </Text>
        )}

        <View className="flex-row items-center mt-3 gap-1">
          <Text type="subtitle">
            {new Date(item.episodes.created ?? 0).toLocaleDateString()}
          </Text>
          <View className="flex-1" />
          <DownloadButton
            id={item.episodes.id}
            uri={item.episodes.enclosures?.[0]?.url ?? ""}
          />
          <Pressable onPress={onDismiss} hitSlop={10}>
            <TabBarIcon name="close-circle-outline" color="#6b7280" size={26} />
          </Pressable>
          <Pressable onPress={onMarkListened} hitSlop={10}>
            <TabBarIcon name="checkmark-circle-outline" color="#22c55e" size={26} />
          </Pressable>
        </View>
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

const Separator = () => <View className="h-3" />;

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
    <View className="flex-1 bg-slate-950" style={{ paddingTop: top }}>
      <FlashList
        contentContainerStyle={{ paddingHorizontal: 12 }}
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
          <View className="pt-4 pb-2 gap-2">
            <Text type="heading">Your Queue</Text>
            <RefreshButton />
          </View>
        }
        ItemSeparatorComponent={Separator}
        ListEmptyComponent={() =>
          loading ? (
            <ActivityIndicator className="mt-8" color="white" />
          ) : (
            <View className="items-center mt-16 px-8 gap-3">
              <Text type="heading" className="text-center">
                Your queue is empty
              </Text>
              <Text type="subtitle" className="text-center">
                Episodes you haven't listened to will appear here. Tap Refresh
                to check for new episodes.
              </Text>
            </View>
          )
        }
        ListFooterComponent={() =>
          episodes.length === episodeLimit ? (
            <Pressable
              className="items-center py-6"
              onPress={() => setEpisodeLimit((l) => l + 25)}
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
