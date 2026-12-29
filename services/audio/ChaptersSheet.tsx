import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { formatTime } from "@/utils/time";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { Doorway } from "@/components/Doorway";
import {
  BottomSheetFlatList,
} from "@gorhom/bottom-sheet";
import { Sheet, type SheetRef } from "@/components/Sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import TrackPlayer, { useProgress } from "react-native-track-player";
import { db } from "@/db/db";
import { episodes } from "@/db/schema";
import { eq } from "drizzle-orm";

export type ChaptersSheetRef = { open: (episodeId: string) => void };

type Chapter = {
  startTime: number;
  title?: string;
  img?: string;
  url?: string;
};

// Module-level cache so we don't re-fetch on every open
const chaptersCache = new Map<string, Chapter[]>();

function ChaptersList({ chapters }: { chapters: Chapter[] }) {
  const { position } = useProgress(500);
  const { bottom } = useSafeAreaInsets();

  const activeIndex = chapters.reduce((best, ch, i) => {
    return ch.startTime <= position ? i : best;
  }, 0);

  return (
    <BottomSheetFlatList
      data={chapters}
      keyExtractor={(_, i) => String(i)}
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 24 }}
      ListHeaderComponent={
        <View className="py-3 mb-1">
          <Text type="heading">Chapters</Text>
        </View>
      }
            renderItem={({ item, index }) => {
        const isActive = index === activeIndex;
        return (
          <Pressable
            onPress={() => TrackPlayer.seekTo(item.startTime)}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            className="flex-row items-center min-h-[48px] py-3 gap-3 border-b border-line"
          >
            <Text
              type="subtitle"
              className="min-w-[56px]"
              style={{ fontVariant: ["tabular-nums"] }}
            >
              {formatTime(item.startTime)}
            </Text>
            <Text
              type={isActive ? "title" : "body"}
              className="flex-1"
              numberOfLines={3}
            >
              {item.title ?? `Chapter ${index + 1}`}
            </Text>
            {isActive && (
              <Doorway size={18} lit />
            )}
          </Pressable>
        );
      }}
    />
  );
}

const ChaptersSheet = forwardRef<ChaptersSheetRef>((_, ref) => {
  const sheetRef = useRef<SheetRef>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(false);
  const [unavailable, setUnavailable] = useState(false);

  useImperativeHandle(ref, () => ({
    open: async (episodeId: string) => {
      setChapters([]);
      setUnavailable(false);
      requestAnimationFrame(() => sheetRef.current?.present());

      if (chaptersCache.has(episodeId)) {
        setChapters(chaptersCache.get(episodeId)!);
        return;
      }

      const [episode] = await db
        .select({ chaptersUrl: episodes.chaptersUrl })
        .from(episodes)
        .where(eq(episodes.id, Number(episodeId)));

      if (!episode?.chaptersUrl) {
        setUnavailable(true);
        return;
      }

      setLoading(true);
      try {
        const res = await fetch(episode.chaptersUrl);
        const json = await res.json() as { chapters?: Chapter[] };
        const list = json.chapters ?? [];
        chaptersCache.set(episodeId, list);
        setChapters(list);
        if (!list.length) setUnavailable(true);
      } catch {
        setUnavailable(true);
      } finally {
        setLoading(false);
      }
    },
  }));

  return (
    <Sheet ref={sheetRef} snapPoints={["50%", "90%"]}>
      <ChaptersList chapters={chapters} />
      {loading ? (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          className="items-center justify-center"
        >
          <ActivityIndicator />
        </View>
      ) : null}
      {unavailable ? (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 60, left: 0, right: 0 }}
          className="px-6 items-center gap-2"
        >
          <Text type="subtitle" className="text-center">
            Couldn't load the chapters
          </Text>
        </View>
      ) : null}
    </Sheet>
  );
});

export default ChaptersSheet;
