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

const PANEL_HEIGHT = 180;

function formatPlaybackTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds - hours * 3600) / 60);
  const secondsLeft = seconds - hours * 3600 - minutes * 60;
  return hours > 0
    ? `${hours}:${minutes < 10 ? "0" : ""}${minutes}:${secondsLeft < 10 ? "0" : ""}${secondsLeft}`
    : `${minutes < 10 ? "0" : ""}${minutes}:${secondsLeft < 10 ? "0" : ""}${secondsLeft}`;
}

function ratio(n: number, d: number) {
  return d > 0 ? Math.max(0, Math.min(1, n / d)) : 0;
}

function AudioSeeker() {
  const progress = useProgress(500);
  const { width } = useWindowDimensions();

  return (
    <View className="flex-row items-center justify-center w-full">
      <Text type="title" className="text-md py-0 absolute left-2">
        {formatPlaybackTime(
          Math.floor(Math.min(progress.position, progress.duration)),
        )}
      </Text>
      <Scrubber
        width={width * 0.6}
        progress={ratio(progress.position, progress.duration)}
        buffer={ratio(progress.buffered, progress.duration)}
        onScrubEnd={async (value) => {
          const newPosition = Math.floor(progress.duration * value);
          await TrackPlayer.seekTo(newPosition);
          const track = await TrackPlayer.getActiveTrack();
          if (track?.id) await saveEpisodeProgress(track.id, newPosition);
        }}
      />
      <Text type="title" className="text-md py-0 absolute right-2">
        {formatPlaybackTime(Math.floor(progress.duration))}
      </Text>
    </View>
  );
}

const HIDDEN = -(PANEL_HEIGHT + 20);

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
        bottomPos.value = withSpring(tabBarOffset, {
          damping: 30,
          stiffness: 200,
        });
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
            backgroundColor: "#4b5563",
            borderRadius: 24,
          },
          animatedStyle,
        ]}
      >
        <View style={{ paddingHorizontal: 12, paddingTop: 8, gap: 4 }}>
          <Text
            type="title"
            className="text-xl py-0 text-center"
            numberOfLines={1}
          >
            {currentTrack?.title}
          </Text>
          <Text type="subtitle" className="py-0 text-center" numberOfLines={1}>
            {currentTrack?.artist}
          </Text>
          <AudioSeeker />
          <View
            style={{
              flexDirection: "row",
              justifyContent: "center",
              alignItems: "center",
              gap: 24,
            }}
          >
            <Pressable activeScale={0.8}>
              <TabBarIcon
                onPress={() => TrackPlayer.seekBy(-15)}
                name="play-back-circle"
                color="white"
                size={45}
              />
            </Pressable>
            <Pressable activeScale={0.8}>
              <TabBarIcon
                onPress={async () =>
                  isPlaying ? TrackPlayer.pause() : TrackPlayer.play()
                }
                name={isPlaying ? "pause-circle-sharp" : "play-circle-sharp"}
                color="white"
                size={60}
              />
            </Pressable>
            <Pressable activeScale={0.8}>
              <TabBarIcon
                onPress={() => TrackPlayer.seekBy(15)}
                name="play-forward-circle"
                color="white"
                size={45}
              />
            </Pressable>
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}
