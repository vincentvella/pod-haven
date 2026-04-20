import { Pressable } from "@/components/Pressable";
import { Text } from "@/components/Text";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import { View, useWindowDimensions } from "react-native";
import TrackPlayer, {
  useActiveTrack,
  useProgress,
  useIsPlaying,
} from "react-native-track-player";
import Scrubber from "@/components/Scrubber";
import { saveEpisodeProgress } from "./progressHandlers";
import { useEffect } from "react";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

const PANEL_HEIGHT = 176;
const HIDDEN = -(PANEL_HEIGHT + 20);

function formatTime(seconds: number) {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return h > 0
    ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
    : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function ratio(n: number, d: number) {
  return d > 0 ? Math.max(0, Math.min(1, n / d)) : 0;
}

function AudioSeeker() {
  const progress = useProgress(500);
  const { width } = useWindowDimensions();

  return (
    <View className="flex-row items-center px-4">
      <Text type="subtitle" className="w-12 text-center text-xs">
        {formatTime(Math.floor(Math.min(progress.position, progress.duration)))}
      </Text>
      <Scrubber
        width={width - 112 - 32}
        progress={ratio(progress.position, progress.duration)}
        buffer={ratio(progress.buffered, progress.duration)}
        onScrubEnd={async (value) => {
          const newPosition = Math.floor(progress.duration * value);
          await TrackPlayer.seekTo(newPosition);
          const track = await TrackPlayer.getActiveTrack();
          if (track?.id) await saveEpisodeProgress(track.id, newPosition);
        }}
      />
      <Text type="subtitle" className="w-12 text-center text-xs">
        {formatTime(Math.floor(progress.duration))}
      </Text>
    </View>
  );
}

export default function TrackPlayerStatusBar() {
  const { playing: isPlaying } = useIsPlaying();
  const currentTrack = useActiveTrack();
  const bottomPos = useSharedValue(HIDDEN);
  const tabBarOffset = 8;

  useEffect(() => {
    bottomPos.value = withSpring(currentTrack ? tabBarOffset : HIDDEN, {
      damping: 40,
      stiffness: 250,
    });
  }, [currentTrack, tabBarOffset]);

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      if (e.translationY > 0) bottomPos.value = tabBarOffset - e.translationY;
    })
    .onEnd((e) => {
      if (e.translationY > PANEL_HEIGHT * 0.4) {
        bottomPos.value = withSpring(HIDDEN, { damping: 30, stiffness: 200 });
        TrackPlayer.reset();
      } else {
        bottomPos.value = withSpring(tabBarOffset, { damping: 30, stiffness: 200 });
      }
    })
    .runOnJS(true);

  const animatedStyle = useAnimatedStyle(() => ({
    bottom: bottomPos.value,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View
        style={[
          {
            position: "absolute",
            left: 8,
            right: 8,
            height: PANEL_HEIGHT,
            borderRadius: 20,
            backgroundColor: "#1e293b", // slate-800
            borderWidth: 1,
            borderColor: "#334155",    // slate-700
            overflow: "hidden",
          },
          animatedStyle,
        ]}
      >
        {/* Drag handle */}
        <View className="items-center pt-2 pb-1">
          <View className="w-8 h-1 rounded-full bg-slate-600" />
        </View>

        <View className="px-4 gap-1">
          <Text type="title" className="text-center" numberOfLines={1}>
            {currentTrack?.title}
          </Text>
          <Text type="subtitle" className="text-center" numberOfLines={1}>
            {currentTrack?.artist}
          </Text>
        </View>

        <AudioSeeker />

        <View className="flex-row justify-center items-center gap-8 mt-1">
          <Pressable activeScale={0.85} onPress={() => TrackPlayer.seekBy(-15)}>
            <TabBarIcon name="play-back-circle" color="#9ca3af" size={40} />
          </Pressable>
          <Pressable
            activeScale={0.85}
            onPress={async () =>
              isPlaying ? TrackPlayer.pause() : TrackPlayer.play()
            }
          >
            <TabBarIcon
              name={isPlaying ? "pause-circle-sharp" : "play-circle-sharp"}
              color="white"
              size={56}
            />
          </Pressable>
          <Pressable activeScale={0.85} onPress={() => TrackPlayer.seekBy(15)}>
            <TabBarIcon name="play-forward-circle" color="#9ca3af" size={40} />
          </Pressable>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}
