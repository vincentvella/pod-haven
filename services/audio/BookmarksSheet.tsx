import { forwardRef, useImperativeHandle, useRef, useState, useCallback } from "react";
import { View, Alert } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import {
  BottomSheetModal,
  BottomSheetScrollView,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBookmarks, addBookmark, deleteBookmark } from "@/db/hooks/bookmarks";
import TrackPlayer from "react-native-track-player";

export type BookmarksSheetRef = {
  open: (episodeId: string, episodeDbId: number) => void;
};

function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function BookmarksList({ episodeId, episodeDbId }: { episodeId: string; episodeDbId: number }) {
  const { data: items } = useBookmarks(episodeId);
  const { bottom } = useSafeAreaInsets();

  const onAdd = async () => {
    if (!episodeId || !episodeDbId) return;
    const position = await TrackPlayer.getPosition();
    Alert.prompt(
      "Add Bookmark",
      `At ${formatTime(Math.floor(position))}`,
      async (label) => {
        await addBookmark(episodeId, episodeDbId, Math.floor(position), label || undefined);
      },
      "plain-text",
      "",
      "default",
    );
  };

  const list = episodeId ? items : [];

  return (
    <BottomSheetScrollView
      contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 24 }}
    >
      <View className="flex-row items-center justify-between py-3 mb-1">
        <Text type="heading">Bookmarks</Text>
        <Pressable
          onPress={onAdd}
          disabled={!episodeId || !episodeDbId}
          className={`flex-row items-center gap-1.5 bg-green-500 rounded-full px-3 py-1.5 ${(!episodeId || !episodeDbId) ? "opacity-40" : ""}`}
        >
          <TabBarIcon name="add" color="black" size={16} />
          <Text className="text-black font-semibold text-sm">Add</Text>
        </Pressable>
      </View>
      {list.length === 0 ? (
        <Text type="subtitle" className="mt-2">No bookmarks yet. Tap Add to save your current position.</Text>
      ) : (
        list.map((item, idx) => (
          <View key={item.id}>
            {idx > 0 && <View className="h-2" />}
            <Pressable
              onPress={async () => { await TrackPlayer.seekTo(item.position); }}
              className="flex-row items-center bg-slate-800 rounded-2xl px-4 py-3 gap-3"
            >
              <View className="w-10 h-10 rounded-full bg-slate-700 items-center justify-center">
                <TabBarIcon name="bookmark" color="#22c55e" size={18} />
              </View>
              <View className="flex-1">
                <Text type="title">{formatTime(item.position)}</Text>
                {item.label && <Text type="subtitle" numberOfLines={1}>{item.label}</Text>}
              </View>
              <Pressable hitSlop={12} onPress={() => deleteBookmark(item.id)}>
                <TabBarIcon name="trash-outline" color="#6b7280" size={18} />
              </Pressable>
            </Pressable>
          </View>
        ))
      )}
    </BottomSheetScrollView>
  );
}

const BookmarksSheet = forwardRef<BookmarksSheetRef>((_, ref) => {
  const sheetRef = useRef<BottomSheetModal>(null);
  const [episodeId, setEpisodeId] = useState("");
  const [episodeDbId, setEpisodeDbId] = useState(0);

  useImperativeHandle(ref, () => ({
    open: (eid, dbId) => {
      setEpisodeId(eid);
      setEpisodeDbId(dbId);
      // Defer present() to the next frame so the BottomSheetModal's internal
      // refs are ready; calling synchronously after setState can hit
      // "Cannot read property '__internalInstanceHandle' of null".
      requestAnimationFrame(() => sheetRef.current?.present());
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
      snapPoints={["50%", "85%"]}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: "#0f172a" }}
      handleIndicatorStyle={{ backgroundColor: "#475569" }}
      animationConfigs={{ damping: 500, stiffness: 1000, overshootClamping: true }}
    >
      <BookmarksList episodeId={episodeId} episodeDbId={episodeDbId} />
    </BottomSheetModal>
  );
});

export default BookmarksSheet;
