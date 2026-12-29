import { useCallback, useRef, forwardRef, useImperativeHandle, useState, useEffect } from "react";
import { View } from "react-native";
import { Text } from "@/components/Text";
import { IconButton } from "@/components/IconButton";
import { Artwork } from "@/components/Artwork";
import {
  BottomSheetFlatList,
} from "@gorhom/bottom-sheet";
import { Sheet, type SheetRef } from "@/components/Sheet";
import TrackPlayer, { Track, useActiveTrack, useTrackPlayerEvents, Event } from "react-native-track-player";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export type UpNextSheetRef = { open: () => void; close: () => void };

function useQueue() {
  const [queue, setQueue] = useState<Track[]>([]);
  const reload = useCallback(() => {
    TrackPlayer.getQueue().then(setQueue).catch(() => {});
  }, []);
  useEffect(reload, [reload]);
  useTrackPlayerEvents(
    [Event.PlaybackActiveTrackChanged, Event.PlaybackQueueEnded],
    reload,
  );
  return { queue, reload };
}

const UpNextSheet = forwardRef<UpNextSheetRef>((_, ref) => {
  const sheetRef = useRef<SheetRef>(null);
  const { bottom } = useSafeAreaInsets();
  const currentTrack = useActiveTrack();
  const { queue, reload } = useQueue();

  useImperativeHandle(ref, () => ({
    open: () => { reload(); requestAnimationFrame(() => sheetRef.current?.present()); },
    close: () => sheetRef.current?.dismiss(),
  }));

  const activeIndex = queue.findIndex((t) => t.id === currentTrack?.id);
  // Show items after the current track
  const upNext = queue.slice(activeIndex + 1);

  const removeTrack = async (track: Track) => {
    const idx = queue.findIndex((t) => t.id === track.id);
    if (idx !== -1) await TrackPlayer.remove(idx);
    reload();
  };

  const moveUp = async (track: Track) => {
    const idx = queue.findIndex((t) => t.id === track.id);
    if (idx > activeIndex + 1) await TrackPlayer.move(idx, idx - 1);
    reload();
  };

  const moveDown = async (track: Track) => {
    const idx = queue.findIndex((t) => t.id === track.id);
    if (idx !== -1 && idx < queue.length - 1) await TrackPlayer.move(idx, idx + 1);
    reload();
  };

  return (
    <Sheet ref={sheetRef} snapPoints={["50%", "90%"]}>
      <BottomSheetFlatList
        data={upNext}
        keyExtractor={(item) => item.id ?? ""}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 24 }}
        ListHeaderComponent={
          <View className="py-3 mb-1">
            <Text type="heading">Up next</Text>
            {upNext.length === 0 && (
              <Text type="subtitle" className="mt-2">Nothing after this episode</Text>
            )}
          </View>
        }
                renderItem={({ item, index }) => (
          <View className="flex-row items-center py-2 gap-3">
            <Artwork uri={item.artwork as string | undefined} size={48} recyclingKey={item.id} />
            <View className="flex-1">
              <Text type="title" numberOfLines={2}>{item.title}</Text>
              <Text type="subtitle" numberOfLines={1}>{item.artist}</Text>
            </View>
            <View className="flex-row">
              <IconButton icon="chevron-up" label={`Move ${item.title} up`} disabled={index === 0} onPress={() => moveUp(item)} />
              <IconButton icon="chevron-down" label={`Move ${item.title} down`} disabled={index === upNext.length - 1} onPress={() => moveDown(item)} />
              <IconButton icon="close" label={`Remove ${item.title}`} onPress={() => removeTrack(item)} />
            </View>
          </View>
        )}
      />
    </Sheet>
  );
});

export default UpNextSheet;
