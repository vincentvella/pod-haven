import { ActivityIndicator, RefreshControl, Share, View } from "react-native";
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
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { dismissEpisode, markEpisodeAsListened } from "@/services/audio/progressHandlers";
import { useRefresh } from "@/hooks/useRefresh";
import { useActionSheet } from "@/context/ActionSheetContext";
import { useSettings } from "@/hooks/useSettings";
import { useVideoContext } from "./_layout";
import { isVideoEnclosure } from "@/services/audio/VideoPlayer";

type EpisodeWithPodcast = ReturnType<
  typeof useReverseChronologicalUnwatchedEpisodesWithPodcastInfo
>["data"][number];

type QueueItemProps = {
  item: EpisodeWithPodcast;
  onPress: () => void;
  onMarkListened: () => void;
  onDismiss: () => void;
  onDismissInfo: () => void;
  onMarkListenedInfo: () => void;
  onShare: () => void;
};

const QueueEpisodeItem = memo(function QueueEpisodeItem({
  item,
  onPress,
  onMarkListened,
  onDismiss,
  onDismissInfo,
  onMarkListenedInfo,
  onShare,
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

        <View className="flex-row items-center mt-3">
          <Text type="subtitle">
            {new Date(item.episodes.created ?? 0).toLocaleDateString()}
          </Text>
          <View className="flex-1" />
          <View className="flex-row items-center gap-2">
            <DownloadButton
              id={item.episodes.id}
              uri={item.episodes.enclosures?.[0]?.url ?? ""}
            />
            <Pressable
              onPress={onShare}
              hitSlop={10}
              className="w-8 h-8 rounded-full bg-slate-700 items-center justify-center"
            >
              <TabBarIcon name="share-outline" color="#9ca3af" size={14} />
            </Pressable>
            <Pressable
              onPress={onDismiss}
              onLongPress={onDismissInfo}
              hitSlop={10}
              className="w-8 h-8 rounded-full bg-slate-700 items-center justify-center"
            >
              <TabBarIcon name="close" color="#9ca3af" size={14} />
            </Pressable>
            <Pressable
              onPress={onMarkListened}
              onLongPress={onMarkListenedInfo}
              hitSlop={10}
              className="w-8 h-8 rounded-full bg-slate-700 items-center justify-center"
            >
              <TabBarIcon name="checkmark" color="#22c55e" size={14} />
            </Pressable>
          </View>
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
  const { settings, update } = useSettings();
  const { data: episodes } =
    useReverseChronologicalUnwatchedEpisodesWithPodcastInfo(episodeLimit, settings.queueOrder);
  const loading = episodes.length === 0;
  const { top } = useSafeAreaInsets();
  const { refresh, status } = useRefresh();
  const { show } = useActionSheet();
  const { playVideo } = useVideoContext();

  const onPressItem = useCallback(
    async (index: number) => {
      const item = episodes[index];
      const enclosure = item.episodes.enclosures?.[0];

      if (enclosure && isVideoEnclosure(enclosure.type)) {
        playVideo({
          uri: enclosure.url,
          episodeId: item.episodes.episodeId ?? "",
          dbId: String(item.episodes.id),
          title: item.episodes.title ?? "",
          artist: item.podcasts?.collectionName ?? "",
          savedProgress: item.episodes.progress ?? undefined,
        });
        return;
      }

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
    [episodes, playVideo],
  );

  const renderItem = useCallback(
    ({ item, index }: ListRenderItemInfo<EpisodeWithPodcast>) => (
      <QueueEpisodeItem
        item={item}
        onPress={() => onPressItem(index)}
        onMarkListened={() => markEpisodeAsListened(item.episodes.episodeId ?? "")}
        onDismiss={() => dismissEpisode(item.episodes.id)}
        onShare={() => {
          const parts = [item.episodes.title, item.episodes.link].filter(Boolean);
          Share.share({ message: parts.join("\n") });
        }}
        onDismissInfo={() =>
          show({
            title: "Dismiss",
            message: "Removes this episode from your queue without marking it as listened.",
          })
        }
        onMarkListenedInfo={() =>
          show({
            title: "Mark as Listened",
            message: "Removes this episode from your queue and marks it as complete.",
          })
        }
      />
    ),
    [onPressItem, show],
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
          <View className="pt-4 pb-2 flex-row items-center justify-between">
            <Text type="heading">Your Queue</Text>
            <Pressable
              onPress={() => update({ queueOrder: settings.queueOrder === "newest" ? "oldest" : "newest" })}
              className="flex-row items-center gap-1.5 bg-slate-800 rounded-full px-3 py-1.5"
              hitSlop={8}
            >
              <TabBarIcon
                name={settings.queueOrder === "oldest" ? "arrow-up" : "arrow-down"}
                color="#9ca3af"
                size={13}
              />
              <Text type="subtitle" className="text-xs">
                {settings.queueOrder === "oldest" ? "Oldest first" : "Newest first"}
              </Text>
            </Pressable>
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
                Episodes you haven't listened to will appear here. Pull down to
                refresh.
              </Text>
            </View>
          )
        }
        onEndReached={() => {
          if (episodes.length === episodeLimit) setEpisodeLimit((l) => l + 25);
        }}
        onEndReachedThreshold={0.3}
        ListFooterComponent={() => <View className="h-32" />}
      />
    </View>
  );
}
