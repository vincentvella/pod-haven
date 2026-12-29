import { forwardRef, useImperativeHandle, useRef, useState, useCallback } from "react";
import { ActivityIndicator, View } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import {
  BottomSheetModal,
  BottomSheetFlatList,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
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

function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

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
      ItemSeparatorComponent={() => <View className="h-1" />}
      renderItem={({ item, index }) => {
        const isActive = index === activeIndex;
        return (
          <Pressable
            onPress={() => TrackPlayer.seekTo(item.startTime)}
            className={`flex-row items-center rounded-2xl px-4 py-3 gap-3 ${
              isActive ? "bg-slate-700" : "bg-slate-800/60"
            }`}
          >
            <Text
              className={`w-12 text-xs font-mono ${isActive ? "text-green-400" : "text-gray-500"}`}
            >
              {formatTime(item.startTime)}
            </Text>
            <Text
              type={isActive ? "title" : "body"}
              className={isActive ? "text-white flex-1" : "flex-1"}
              numberOfLines={1}
            >
              {item.title ?? `Chapter ${index + 1}`}
            </Text>
            {isActive && (
              <TabBarIcon name="volume-medium" color="#22c55e" size={16} />
            )}
          </Pressable>
        );
      }}
    />
  );
}

const ChaptersSheet = forwardRef<ChaptersSheetRef>((_, ref) => {
  const sheetRef = useRef<BottomSheetModal>(null);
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

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.55} />
    ),
    [],
  );

  return (
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={["50%", "90%"]}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: "#0f172a" }}
      handleIndicatorStyle={{ backgroundColor: "#475569" }}
      animationConfigs={{ damping: 500, stiffness: 1000, overshootClamping: true }}
    >
      <ChaptersList chapters={chapters} />
      {loading ? (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          className="items-center justify-center"
        >
          <ActivityIndicator color="white" />
        </View>
      ) : null}
      {unavailable ? (
        <View
          pointerEvents="none"
          style={{ position: "absolute", top: 60, left: 0, right: 0 }}
          className="px-6 items-center gap-2"
        >
          <Text type="subtitle" className="text-center">
            This episode doesn't include chapter markers.
          </Text>
        </View>
      ) : null}
    </BottomSheetModal>
  );
});

export default ChaptersSheet;
