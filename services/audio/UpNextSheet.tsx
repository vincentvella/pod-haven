import { useCallback, useRef, forwardRef, useImperativeHandle, useState, useEffect } from "react";
import { View } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import {
  BottomSheetModal,
  BottomSheetFlatList,
  BottomSheetBackdrop,
} from "@gorhom/bottom-sheet";
import type { BottomSheetBackdropProps } from "@gorhom/bottom-sheet";
import TrackPlayer, { Track, useActiveTrack, useTrackPlayerEvents, Event } from "react-native-track-player";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Image } from "@/components/Image";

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
  const sheetRef = useRef<BottomSheetModal>(null);
  const { bottom } = useSafeAreaInsets();
  const currentTrack = useActiveTrack();
  const { queue, reload } = useQueue();

  useImperativeHandle(ref, () => ({
    open: () => { reload(); requestAnimationFrame(() => sheetRef.current?.present()); },
    close: () => sheetRef.current?.dismiss(),
  }));

  const renderBackdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop {...props} disappearsOnIndex={-1} appearsOnIndex={0} opacity={0.55} />
    ),
    [],
  );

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
    <BottomSheetModal
      ref={sheetRef}
      snapPoints={["50%", "90%"]}
      enablePanDownToClose
      backdropComponent={renderBackdrop}
      backgroundStyle={{ backgroundColor: "#0f172a" }}
      handleIndicatorStyle={{ backgroundColor: "#475569" }}
      animationConfigs={{ damping: 500, stiffness: 1000, overshootClamping: true }}
    >
      <BottomSheetFlatList
        data={upNext}
        keyExtractor={(item) => item.id ?? ""}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: bottom + 24 }}
        ListHeaderComponent={
          <View className="py-3 mb-1">
            <Text type="heading">Up Next</Text>
            {upNext.length === 0 && (
              <Text type="subtitle" className="mt-2">Nothing queued after this episode.</Text>
            )}
          </View>
        }
        ItemSeparatorComponent={() => <View className="h-2" />}
        renderItem={({ item, index }) => (
          <View className="flex-row items-center bg-slate-800 rounded-2xl px-3 py-3 gap-3">
            <Image
              source={item.artwork || null}
              recyclingKey={item.id}
              className="w-12 h-12 rounded-xl"
              contentFit="cover"
            />
            <View className="flex-1">
              <Text type="title" numberOfLines={1}>{item.title}</Text>
              <Text type="subtitle" numberOfLines={1}>{item.artist}</Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Pressable hitSlop={8} onPress={() => moveUp(item)} disabled={index === 0}>
                <TabBarIcon name="chevron-up" color={index === 0 ? "#334155" : "#9ca3af"} size={20} />
              </Pressable>
              <Pressable hitSlop={8} onPress={() => moveDown(item)} disabled={index === upNext.length - 1}>
                <TabBarIcon name="chevron-down" color={index === upNext.length - 1 ? "#334155" : "#9ca3af"} size={20} />
              </Pressable>
              <Pressable hitSlop={8} onPress={() => removeTrack(item)}>
                <TabBarIcon name="close-circle" color="#6b7280" size={20} />
              </Pressable>
            </View>
          </View>
        )}
      />
    </BottomSheetModal>
  );
});

export default UpNextSheet;
