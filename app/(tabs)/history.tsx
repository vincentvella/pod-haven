import { memo, useCallback, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FlashList, ListRenderItemInfo } from "@shopify/flash-list";
import { Text } from "@/components/Text";
import { Image } from "@/components/Image";
import { Pressable } from "@/components/Pressable";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { useListenedEpisodes } from "@/db/hooks/episodes";
import { useAllBookmarks, deleteBookmark } from "@/db/hooks/bookmarks";
import TrackPlayer from "react-native-track-player";
import { db } from "@/db/db";
import { podcasts as podcastsTable, episodes as episodesTable } from "@/db/schema";
import { eq } from "drizzle-orm";
import { convertItemsToTracks } from "@/services/audio/convertEpisodesToTracks";

type HistoryRow = ReturnType<typeof useListenedEpisodes>["data"][number];
type BookmarkRow = ReturnType<typeof useAllBookmarks>["data"][number];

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

function formatPosition(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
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

const BookmarkItem = memo(function BookmarkItem({
  item,
  onPress,
  onDelete,
}: {
  item: BookmarkRow;
  onPress: () => void;
  onDelete: () => void;
}) {
  return (
    <Pressable onPress={onPress} className="flex-row items-center bg-slate-800 rounded-2xl px-3 py-3 gap-3">
      <Image
        source={item.podcast?.artworkUrl600 ?? ""}
        className="w-12 h-12 rounded-xl"
        contentFit="cover"
      />
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text type="title" className="text-green-400 text-xs font-mono">
            {formatPosition(item.bookmark.position)}
          </Text>
          {item.bookmark.label ? (
            <Text type="title" numberOfLines={1} className="flex-1">
              {item.bookmark.label}
            </Text>
          ) : null}
        </View>
        <Text type="subtitle" numberOfLines={1}>{item.episode?.title}</Text>
        <Text type="subtitle" className="text-xs" numberOfLines={1}>
          {item.podcast?.collectionName}
        </Text>
      </View>
      <Pressable hitSlop={12} onPress={onDelete}>
        <TabBarIcon name="trash-outline" color="#6b7280" size={18} />
      </Pressable>
    </Pressable>
  );
});

const Separator = () => <View className="h-3" />;

type Tab = "listened" | "bookmarks";

function SegmentedControl({ value, onChange }: { value: Tab; onChange: (v: Tab) => void }) {
  const Tab = ({ v, label }: { v: Tab; label: string }) => (
    <Pressable
      onPress={() => onChange(v)}
      className={`flex-1 items-center py-2 rounded-lg ${value === v ? "bg-slate-700" : ""}`}
    >
      <Text className={value === v ? "text-white font-semibold text-sm" : "text-gray-400 text-sm"}>
        {label}
      </Text>
    </Pressable>
  );
  return (
    <View className="flex-row bg-slate-800 rounded-xl p-1 mt-2">
      <Tab v="listened" label="Listened" />
      <Tab v="bookmarks" label="Bookmarks" />
    </View>
  );
}

export default function HistoryScreen() {
  const { top } = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>("listened");
  const [limit, setLimit] = useState(50);
  const { data: listened, updatedAt: listenedAt } = useListenedEpisodes(limit);
  const { data: bookmarks, updatedAt: bookmarksAt } = useAllBookmarks(limit);
  const listenedLoading = listenedAt === undefined;
  const bookmarksLoading = bookmarksAt === undefined;

  const onPressHistory = useCallback(async (item: HistoryRow) => {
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

  const onPressBookmark = useCallback(async (item: BookmarkRow) => {
    if (!item.episode) return;
    const [pod] = await db
      .select()
      .from(podcastsTable)
      .where(eq(podcastsTable.feedUrl, item.podcast?.feedUrl ?? ""));
    const [ep] = await db
      .select()
      .from(episodesTable)
      .where(eq(episodesTable.id, item.episode.id));
    if (!pod || !ep) return;
    const tracks = convertItemsToTracks([{ episodes: ep, podcasts: pod }]);
    await TrackPlayer.reset();
    await TrackPlayer.add(tracks);
    await TrackPlayer.seekTo(item.bookmark.position);
    await TrackPlayer.play();
  }, []);

  const header = (
    <View className="pt-4 pb-2 gap-1">
      <Text type="heading">History</Text>
      <SegmentedControl value={tab} onChange={setTab} />
    </View>
  );

  if (tab === "bookmarks") {
    return (
      <View className="flex-1 bg-slate-950" style={{ paddingTop: top }}>
        <FlashList
          contentContainerStyle={{ paddingHorizontal: 12 }}
          data={bookmarks}
          keyExtractor={(item) => String(item.bookmark.id)}
          renderItem={({ item }: ListRenderItemInfo<BookmarkRow>) => (
            <BookmarkItem
              item={item}
              onPress={() => onPressBookmark(item)}
              onDelete={() => deleteBookmark(item.bookmark.id)}
            />
          )}
          ItemSeparatorComponent={Separator}
          ListHeaderComponent={header}
          ListEmptyComponent={() =>
            bookmarksLoading ? (
              <ActivityIndicator className="mt-8" color="white" />
            ) : (
              <View className="items-center mt-16 px-8 gap-3">
                <Text type="heading" className="text-center">No bookmarks yet</Text>
                <Text type="subtitle" className="text-center">
                  Tap the bookmark icon in the player to save a timestamp.
                </Text>
              </View>
            )
          }
          onEndReached={() => {
            if (bookmarks.length === limit) setLimit((l) => l + 50);
          }}
          onEndReachedThreshold={0.3}
          ListFooterComponent={() => <View className="h-32" />}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-slate-950" style={{ paddingTop: top }}>
      <FlashList
        contentContainerStyle={{ paddingHorizontal: 12 }}
        data={listened}
        keyExtractor={(item) => item.episodes.episodeId ?? String(item.episodes.id)}
        renderItem={({ item }: ListRenderItemInfo<HistoryRow>) => (
          <HistoryItem item={item} onPress={() => onPressHistory(item)} />
        )}
        ItemSeparatorComponent={Separator}
        ListHeaderComponent={header}
        ListEmptyComponent={() =>
          listenedLoading ? (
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
          if (listened.length === limit) setLimit((l) => l + 50);
        }}
        onEndReachedThreshold={0.3}
        ListFooterComponent={() => <View className="h-32" />}
      />
    </View>
  );
}
