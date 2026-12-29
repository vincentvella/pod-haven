import { useEffect } from "react";
import { View } from "react-native";
import { router } from "expo-router";
import TrackPlayer, { useProgress } from "react-native-track-player";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Artwork } from "@/components/Artwork";
import { Doorway } from "@/components/Doorway";
import { Pressable } from "@/components/Pressable";
import { ProgressLine } from "@/components/ProgressLine";
import { Text } from "@/components/Text";
import { setSleepTimer } from "./sleepTimer";
import { usePlayer, useSpeed } from "./usePlayer";

function stop() {
  setSleepTimer({ mode: "off" });
  TrackPlayer.reset();
}

function Progress() {
  const { position, duration } = useProgress(1000);
  return <ProgressLine value={duration > 0 ? position / duration : 0} />;
}

/** Sits above the tab bar on every tab. Tap for the full player, swipe down to stop. */
export function MiniPlayer({ atScreenBottom = false }: { atScreenBottom?: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const { track, playing, failed, toggle } = usePlayer();
  const { speed } = useSpeed(track?.feedUrl ?? "");

  useEffect(() => {
    if (track) TrackPlayer.setRate(speed);
  }, [track, speed]);

  if (!track) return null;

  const swipeDown = Gesture.Pan()
    .activeOffsetY(12)
    .onEnd((e) => {
      if (e.translationY > 32) stop();
    })
    .runOnJS(true);

  return (
    <GestureDetector gesture={swipeDown}>
      <View
        className="bg-card border-t border-line px-4 pt-2 gap-2"
        style={{ paddingBottom: atScreenBottom ? Math.max(8, bottom) : 8 }}
      >
        <View className="flex-row items-center gap-3">
          <Pressable
            className="flex-1 flex-row items-center gap-3"
            onPress={() => router.navigate("/player")}
            accessibilityRole="button"
            accessibilityLabel={`${track.title}, ${failed ? "couldn't load" : track.artist}`}
            accessibilityHint="Opens the player"
            accessibilityActions={[{ name: "stop", label: "Stop and close" }]}
            onAccessibilityAction={stop}
          >
            <Artwork uri={track.artwork as string | undefined} size={48} />
            <View className="flex-1">
              <Text type="title" numberOfLines={1} maxFontSizeMultiplier={1.6}>{track.title}</Text>
              <Text
                type="subtitle"
                className={failed ? "text-danger" : ""}
                numberOfLines={1}
                maxFontSizeMultiplier={1.6}
              >
                {failed ? "Couldn't load. Tap play to retry" : track.artist}
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={toggle}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={playing ? "Pause" : "Play"}
          >
            <Doorway size={40} lit={playing} icon={playing ? "pause" : "play"} />
          </Pressable>
        </View>
        <Progress />
      </View>
    </GestureDetector>
  );
}
