import { memo, useCallback, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList, ListRenderItemInfo } from "@shopify/flash-list";
import { Text } from "@/components/Text";
import { Image } from "@/components/Image";
import { Pressable } from "@/components/Pressable";
import { useListenedEpisodes } from "@/db/hooks/episodes";
import TrackPlayer from "react-native-track-player";
import { db } from "@/db/db";
import { podcasts as podcastsTable, episodes as episodesTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import { convertItemsToTracks } from "@/services/audio/convertEpisodesToTracks";

type HistoryRow = ReturnType<typeof useListenedEpisodes>["data"][number];

function formatRelative(ts: number | null): string {
  if (!ts) return "";
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return mins <= 1 ? "Just now" : `${mins}m ago`;
  const hrs = Math.floor(diff / 3_600_000);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(diff / 86_400_000);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

const HistoryItem = memo(function HistoryItem({
  item,
  onPress,
}: {
  item: HistoryRow;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} className="flex-row items-center bg-slate-800 rounded-2xl px-3 py-3 gap-3">
      <Image
        source={item.podcasts?.artworkUrl600 ?? ""}
        className="w-12 h-12 rounded-xl"
        contentFit="cover"
      />
      <View className="flex-1">
        <Text type="title" numberOfLines={2}>{item.episodes.title}</Text>
        <Text type="subtitle" numberOfLines={1}>{item.podcasts?.collectionName}</Text>
      </View>
      <Text type="subtitle" className="text-xs shrink-0">
        {formatRelative(item.episodes.listenedAt)}
      </Text>
    </Pressable>
  );
});

const Separator = () => <View className="h-3" />;

export default function HistoryScreen() {
  const { top } = useSafeAreaInsets();
  const [limit, setLimit] = useState(50);
  const { data, updatedAt } = useListenedEpisodes(limit);
  const loading = updatedAt === undefined;

  const onPress = useCallback(async (item: HistoryRow) => {
    const [pod] = await db
      .select()
      .from(podcastsTable)
      .where(eq(podcastsTable.feedUrl, item.podcasts?.feedUrl ?? ""));
    const [ep] = await db
      .select()
      .from(episodesTable)
      .where(eq(episodesTable.id, item.episodes.id));
    if (!pod || !ep) return;
    const tracks = convertItemsToTracks([{ episodes: ep, podcasts: pod }]);
    await TrackPlayer.reset();
    await TrackPlayer.add(tracks);
    await TrackPlayer.play();
  }, []);

  return (
    <View className="flex-1 bg-slate-950" style={{ paddingTop: top }}>
      <FlashList
        contentContainerStyle={{ paddingHorizontal: 12 }}
        data={data}
        keyExtractor={(item) => item.episodes.episodeId ?? String(item.episodes.id)}
        renderItem={({ item }: ListRenderItemInfo<HistoryRow>) => (
          <HistoryItem item={item} onPress={() => onPress(item)} />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={
          <View className="pt-4 pb-2">
            <Text type="heading">History</Text>
          </View>
        }
        ListEmptyComponent={() =>
          loading ? (
            <ActivityIndicator className="mt-8" color="white" />
          ) : (
            <View className="items-center mt-16 px-8 gap-3">
              <Text type="heading" className="text-center">No history yet</Text>
              <Text type="subtitle" className="text-center">
                Episodes you finish or mark as listened will appear here.
              </Text>
            </View>
          )
        }
        onEndReached={() => {
          if (data.length === limit) setLimit((l) => l + 50);
        }}
        onEndReachedThreshold={0.3}
        ListFooterComponent={() => <View className="h-32" />}
      />
    </View>
  );
}
