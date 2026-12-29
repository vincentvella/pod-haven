import { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, Share, View } from "react-native";
import { router } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useActiveTrack, useIsPlaying } from "react-native-track-player";
import { Button } from "@/components/Button";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { EpisodeRow } from "@/components/EpisodeRow";
import { Text } from "@/components/Text";
import { useActionSheet } from "@/context/ActionSheetContext";
import { useReverseChronologicalUnwatchedEpisodesWithPodcastInfo } from "@/db/hooks/episodes";
import { usePodcasts } from "@/db/hooks/podcasts";
import { usePagePadding } from "@/hooks/usePagePadding";
import { useRefresh } from "@/hooks/useRefresh";
import { useSettings } from "@/hooks/useSettings";
import { playEpisodes } from "@/services/audio/play";
import { dismissEpisode, markEpisodeAsListened } from "@/services/audio/progressHandlers";
import { isVideoEnclosure } from "@/services/audio/VideoPlayer";
import { useColors } from "@/services/theme/useColors";
import { useVideoContext } from "./_layout";

type Row = ReturnType<typeof useReverseChronologicalUnwatchedEpisodesWithPodcastInfo>["data"][number];

export default function QueueScreen() {
  const [limit, setLimit] = useState(25);
  const { settings, update } = useSettings();
  const { data: rows, loaded } =
    useReverseChronologicalUnwatchedEpisodesWithPodcastInfo(limit, settings.queueOrder);
  const { data: podcasts } = usePodcasts();
  const { top } = useSafeAreaInsets();
  const paddingHorizontal = usePagePadding();
  const colors = useColors();
  const { refresh, refreshing } = useRefresh();
  const { show } = useActionSheet();
  const { playVideo } = useVideoContext();
  const activeId = useActiveTrack()?.id;
  const { playing } = useIsPlaying();

  const onPress = useCallback(
    async (index: number) => {
      const { episodes: episode, podcasts: podcast } = rows[index];
      if (String(episode.id) === activeId) return router.navigate("/player");
      const enclosure = episode.enclosures?.[0];
      if (enclosure && isVideoEnclosure(enclosure.type)) {
        playVideo({
          uri: enclosure.url,
          episodeId: episode.id,
          title: episode.title ?? "",
          artist: podcast?.collectionName ?? "",
          savedProgress: episode.progress ?? undefined,
        });
        return;
      }
      await playEpisodes(rows.slice(index));
    },
    [rows, activeId, playVideo],
  );

  const onMore = useCallback(
    ({ episodes: episode, podcasts: podcast }: Row) =>
      show({
        title: episode.title ?? "Episode",
        actions: [
          { label: "Mark as listened", onPress: () => markEpisodeAsListened(episode.id) },
          { label: "Remove from queue", onPress: () => dismissEpisode(episode.id) },
          ...(podcast
            ? [{ label: "Go to podcast", onPress: () => router.navigate(`/podcast/${podcast.id}`) }]
            : []),
          {
            label: "Share",
            onPress: () => {
              Share.share({ message: [episode.title, episode.link].filter(Boolean).join("\n") });
            },
          },
        ],
      }),
    [show],
  );

  const newestFirst = settings.queueOrder === "newest";
  const order = newestFirst ? "Newest first" : "Oldest first";

  return (
    <View className="flex-1 bg-page" style={{ paddingTop: top }}>
      <FlashList
        maintainVisibleContentPosition={{ disabled: true }}
        contentContainerStyle={{ paddingHorizontal, paddingBottom: 24 }}
        data={rows}
        extraData={[activeId, playing]}
        keyExtractor={(item) => String(item.episodes.id)}
        renderItem={({ item, index }) => {
          const current = String(item.episodes.id) === activeId;
          return (
            <EpisodeRow
              episode={item.episodes}
              show={{
                name: item.podcasts?.collectionName ?? null,
                artwork: item.podcasts?.artworkUrl600 ?? null,
              }}
              current={current}
              playing={current && !!playing}
              onPress={() => onPress(index)}
              onMore={() => onMore(item)}
            />
          );
        }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => { refresh(); }} tintColor={colors.faint} />
        }
        ListHeaderComponent={
          <View className="pt-4 pb-2 flex-row flex-wrap items-center justify-between gap-2">
            <Text type="heading">Your queue</Text>
            {rows.length > 1 && (
              <Chip
                label={order}
                icon={newestFirst ? "arrow-down" : "arrow-up"}
                accessibilityLabel={`${order}. Change order`}
                onPress={() => update({ queueOrder: newestFirst ? "oldest" : "newest" })}
              />
            )}
          </View>
        }
        ListEmptyComponent={
          !loaded ? (
            <ActivityIndicator className="mt-16" color={colors.faint} />
          ) : podcasts.length === 0 ? (
            <EmptyState title="No shows here yet" message="Follow a podcast and its newest episode lands here">
              <Button label="Find a podcast" kind="primary" onPress={() => router.navigate("/(tabs)/search")} />
            </EmptyState>
          ) : (
            <EmptyState
              title="You're all caught up"
              message="New episodes land here. Older ones are on each show's page in your library"
            />
          )
        }
        onEndReached={() => {
          if (rows.length === limit) setLimit((l) => l + 25);
        }}
        onEndReachedThreshold={0.3}
      />
    </View>
  );
}
