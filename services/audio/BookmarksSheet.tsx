import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { View, Alert } from "react-native";
import { formatTime } from "@/utils/time";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { Button } from "@/components/Button";
import { IconButton } from "@/components/IconButton";
import {
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { Sheet, type SheetRef } from "@/components/Sheet";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { analytics } from "@/services/analytics/analytics";
import { useBookmarks, addBookmark, deleteBookmark } from "@/db/hooks/bookmarks";
import TrackPlayer from "react-native-track-player";

export type BookmarksSheetRef = {
  open: (episodeId: number) => void;
};

function BookmarksList({ episodeId }: { episodeId: number }) {
  const { data: items } = useBookmarks(episodeId);
  const { bottom } = useSafeAreaInsets();

  const onAdd = async () => {
    if (!episodeId) return;
    const position = await TrackPlayer.getPosition();
    Alert.prompt(
      "Add bookmark",
      `At ${formatTime(Math.floor(position))}`,
      async (label) => {
        await addBookmark(episodeId, Math.floor(position), label || undefined);
        analytics?.capture("bookmark added", {});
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
        <Button label="Add here" kind="primary" onPress={onAdd} />
      </View>
      {list.length === 0 ? (
        <Text type="subtitle" className="mt-2">Save a spot in this episode to come back to it later</Text>
      ) : (
        list.map((item) => (
          <View key={item.id} className="flex-row items-center border-b border-line">
            <Pressable
              onPress={() => TrackPlayer.seekTo(item.position)}
              accessibilityRole="button"
              accessibilityLabel={`${item.label ?? "Bookmark"} at ${formatTime(item.position)}`}
              className="flex-1 min-h-[56px] justify-center py-2"
            >
              <Text type="title" style={{ fontVariant: ["tabular-nums"] }}>{formatTime(item.position)}</Text>
              {item.label && <Text type="subtitle" numberOfLines={2}>{item.label}</Text>}
            </Pressable>
            <IconButton icon="trash-outline" label="Delete bookmark" onPress={() => deleteBookmark(item.id)} />
          </View>
        ))
      )}
    </BottomSheetScrollView>
  );
}

const BookmarksSheet = forwardRef<BookmarksSheetRef>((_, ref) => {
  const sheetRef = useRef<SheetRef>(null);
  const [episodeId, setEpisodeId] = useState(0);

  useImperativeHandle(ref, () => ({
    open: (id) => {
      setEpisodeId(id);
      // Defer present() to the next frame so the BottomSheetModal's internal
      // refs are ready; calling synchronously after setState can hit
      // "Cannot read property '__internalInstanceHandle' of null".
      requestAnimationFrame(() => sheetRef.current?.present());
    },
  }));

  return (
    <Sheet ref={sheetRef} snapPoints={["50%", "85%"]}>
      <BookmarksList episodeId={episodeId} />
    </Sheet>
  );
});

export default BookmarksSheet;
