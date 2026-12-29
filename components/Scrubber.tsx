import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import { scheduleOnRN } from "react-native-worklets";
import { formatTime } from "@/utils/time";

type Props = {
  position: number;
  duration: number;
  buffered: number;
  /** Seconds moved by one VoiceOver swipe. */
  step: number;
  onSeek: (seconds: number) => void;
};

const THUMB = 16;

export default function Scrubber({ position, duration, buffered, step, onSeek }: Props) {
  const width = useSharedValue(0);
  const value = useSharedValue(0);
  const scrubbing = useSharedValue(false);
  const ratio = (n: number) => (duration > 0 ? Math.max(0, Math.min(1, n / duration)) : 0);

  useEffect(() => {
    if (!scrubbing.value) value.value = ratio(position);
  }, [position, duration]);

  const seekTo = (v: number) => {
    if (duration > 0) onSeek(Math.floor(v * duration));
  };
  const clamp = (x: number) => {
    "worklet";
    return width.value > 0 ? Math.max(0, Math.min(1, x / width.value)) : 0;
  };

  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      scrubbing.value = true;
      value.value = clamp(e.x);
    })
    .onUpdate((e) => {
      value.value = clamp(e.x);
    })
    .onEnd((e) => {
      scheduleOnRN(seekTo, clamp(e.x));
    })
    .onFinalize(() => {
      scrubbing.value = false;
    });

  // A pan only ends if the finger moved, so taps need their own gesture
  const tap = Gesture.Tap().onEnd((e) => {
    value.value = clamp(e.x);
    scheduleOnRN(seekTo, clamp(e.x));
  });

  const fill = useAnimatedStyle(() => ({
    transform: [{ translateX: (value.value - 1) * width.value }],
  }));
  const thumb = useAnimatedStyle(() => ({
    transform: [{ translateX: value.value * width.value - THUMB / 2 }],
  }));

  return (
    <GestureDetector gesture={Gesture.Race(pan, tap)}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Position"
        accessibilityValue={{ text: `${formatTime(position)} of ${formatTime(duration)}` }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) =>
          onSeek(Math.max(0, Math.min(duration, position + (nativeEvent.actionName === "increment" ? step : -step))))
        }
        onLayout={(e) => { width.value = e.nativeEvent.layout.width; }}
        className="h-11 justify-center"
      >
        <View className="h-1.5 rounded-full bg-raised overflow-hidden">
          <View className="absolute h-1.5 bg-line" style={{ width: `${ratio(buffered) * 100}%` }} />
          <Animated.View className="h-1.5 w-full rounded-full bg-moss" style={fill} />
        </View>
        <Animated.View
          className="absolute rounded-full bg-moss"
          style={[{ width: THUMB, height: THUMB }, thumb]}
        />
      </View>
    </GestureDetector>
  );
}
