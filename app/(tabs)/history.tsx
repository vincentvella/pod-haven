import { useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { FlashList } from "@shopify/flash-list";
import { eq } from "drizzle-orm";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Artwork } from "@/components/Artwork";
import { EmptyState } from "@/components/EmptyState";
import { IconButton } from "@/components/IconButton";
import { Pressable } from "@/components/Pressable";
import { Segments } from "@/components/Segments";
import { Text } from "@/components/Text";
import { db } from "@/db/db";
import { deleteBookmark, useAllBookmarks } from "@/db/hooks/bookmarks";
import { useListenedEpisodes } from "@/db/hooks/episodes";
import { episodes, podcasts } from "@/db/schema";
import { usePagePadding } from "@/hooks/usePagePadding";
import { playEpisodes } from "@/services/audio/play";
import { useColors } from "@/services/theme/useColors";
import { formatDate, formatTime } from "@/utils/time";

function formatRelative(ts: number | null): string {
  if (!ts) return "";
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return mins <= 1 ? "Just now" : `${mins} min ago`;
  const hrs = Math.floor(diff / 3_600_000);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.floor(diff / 86_400_000);
  if (days < 7) return days === 1 ? "Yesterday" : `${days} days ago`;
  return formatDate(ts);
}

async function play(episodeId: number, position?: number) {
  const [row] = await db
    .select()
    .from(episodes)
    .innerJoin(podcasts, eq(episodes.podcastId, podcasts.id))
    .where(eq(episodes.id, episodeId));
  if (row) await playEpisodes([row], position);
}

type RowProps = {
  artwork: string | null | undefined;
  recyclingKey: string;
  title: string | null | undefined;
  lines: (string | null | undefined)[];
  onPress: () => void;
  onDelete?: () => void;
};

function Row({ artwork, recyclingKey, title, lines, onPress, onDelete }: RowProps) {
  const shown = lines.filter(Boolean);
  return (
    <View className="flex-row items-center border-b border-line">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={[title, ...shown].join(", ")}
        accessibilityHint="Plays this episode"
        className="flex-1 flex-row items-center gap-3 py-3"
      >
        <Artwork uri={artwork} size={56} recyclingKey={recyclingKey} />
        <View className="flex-1 gap-0.5">
          <Text type="title" numberOfLines={2}>{title}</Text>
          {shown.map((line, i) => <Text key={i} type="subtitle" numberOfLines={1}>{line}</Text>)}
        </View>
      </Pressable>
      {onDelete && <IconButton icon="trash-outline" label="Delete bookmark" onPress={onDelete} />}
    </View>
  );
}

const TABS = ["Listened", "Bookmarks"] as const;

export default function HistoryScreen() {
  const { top } = useSafeAreaInsets();
  const paddingHorizontal = usePagePadding();
  const colors = useColors();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState(TABS.find((t) => t === params.tab) ?? "Listened");
  const [limit, setLimit] = useState(50);
  const listened = useListenedEpisodes(limit);
  const bookmarks = useAllBookmarks(limit);

  const showing = tab === "Listened" ? listened : bookmarks;
  const more = () => {
    if (showing.data.length === limit) setLimit((l) => l + 50);
  };
  const list = {
    contentContainerStyle: { paddingHorizontal, paddingBottom: 24 },
    onEndReached: more,
    onEndReachedThreshold: 0.3,
    ListHeaderComponent: (
      <View className="pt-4 pb-2 gap-3">
        <Text type="heading">History</Text>
        <Segments options={TABS} value={tab} format={(t) => t} onChange={setTab} />
      </View>
    ),
    ListEmptyComponent:
      showing.updatedAt === undefined ? (
        <ActivityIndicator className="mt-16" color={colors.faint} />
      ) : tab === "Listened" ? (
        <EmptyState title="Nothing finished yet" message="Episodes you've listened to show up here" />
      ) : (
        <EmptyState title="No bookmarks yet" message="Save a spot from the player and find it here" />
      ),
  };

  return (
    <View className="flex-1 bg-page" style={{ paddingTop: top }}>
      {tab === "Listened" ? (
        <FlashList
          {...list}
          key="listened"
          data={listened.data}
          keyExtractor={(item) => String(item.episodes.id)}
          renderItem={({ item }) => (
            <Row
              artwork={item.podcasts?.artworkUrl600}
              recyclingKey={String(item.episodes.id)}
              title={item.episodes.title}
              lines={[item.podcasts?.collectionName, formatRelative(item.episodes.listenedAt)]}
              onPress={() => play(item.episodes.id)}
            />
          )}
        />
      ) : (
        <FlashList
          {...list}
          key="bookmarks"
          data={bookmarks.data}
          keyExtractor={(item) => String(item.bookmark.id)}
          renderItem={({ item }) => (
            <Row
              artwork={item.podcast?.artworkUrl600}
              recyclingKey={String(item.bookmark.id)}
              title={item.bookmark.label || item.episode?.title}
              lines={[
                item.bookmark.label ? item.episode?.title : null,
                item.podcast?.collectionName,
                formatTime(item.bookmark.position),
              ]}
              onPress={() => { if (item.episode) play(item.episode.id, item.bookmark.position); }}
              onDelete={() => deleteBookmark(item.bookmark.id)}
            />
          )}
        />
      )}
    </View>
  );
}
