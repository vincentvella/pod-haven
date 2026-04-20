import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from "react-native-reanimated";
import { Gesture, GestureDetector } from "react-native-gesture-handler";

interface ScrubberProps {
  width: number;
  progress: number;
  buffer?: number;
  onScrubStart?: () => void;
  onScrubEnd?: (value: number) => void;
  tapActive?: boolean;
  thumbSize?: number;
}

const TRACK_HEIGHT = 4;
const DEFAULT_THUMB = 14;

export default function Scrubber({
  width,
  progress,
  buffer = 0,
  onScrubStart,
  onScrubEnd,
  tapActive = true,
  thumbSize = DEFAULT_THUMB,
}: ScrubberProps) {
  const displayProgress = useSharedValue(0);
  const displayBuffer = useSharedValue(0);
  const scrubbing = useSharedValue(false);

  useEffect(() => {
    if (!scrubbing.value) {
      displayProgress.value = withTiming(progress, { duration: 250 });
    }
  }, [progress]);

  useEffect(() => {
    displayBuffer.value = withTiming(buffer, { duration: 250 });
  }, [buffer]);

  const emitStart = () => onScrubStart?.();
  const emitEnd = (v: number) => onScrubEnd?.(v);

  const clampX = (x: number) => {
    'worklet';
    return Math.max(0, Math.min(1, x / width));
  };

  const pan = Gesture.Pan()
    .minDistance(0)
    .onBegin((e) => {
      scrubbing.value = true;
      displayProgress.value = clampX(e.x);
      if (onScrubStart) runOnJS(emitStart)();
    })
    .onUpdate((e) => {
      displayProgress.value = clampX(e.x);
    })
    .onEnd((e) => {
      scrubbing.value = false;
      const v = clampX(e.x);
      displayProgress.value = v;
      if (onScrubEnd) runOnJS(emitEnd)(v);
    });

  const tap = Gesture.Tap().onEnd((e) => {
    'worklet';
    if (!tapActive) return;
    const v = clampX(e.x);
    displayProgress.value = v;
    if (onScrubEnd) runOnJS(emitEnd)(v);
  });

  const gesture = tapActive ? Gesture.Race(pan, tap) : pan;

  const bufferStyle = useAnimatedStyle(() => ({
    width: displayBuffer.value * width,
  }));

  const fillStyle = useAnimatedStyle(() => ({
    width: displayProgress.value * width,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: displayProgress.value * width - thumbSize / 2 }],
  }));

  return (
    <GestureDetector gesture={gesture}>
      <View style={{ width, height: Math.max(thumbSize, TRACK_HEIGHT + 16), justifyContent: "center" }}>
        <View style={{ width, height: TRACK_HEIGHT, backgroundColor: "#6b7280", borderRadius: 2 }}>
          <Animated.View style={[{ height: TRACK_HEIGHT, backgroundColor: "#9ca3af", borderRadius: 2, position: "absolute" }, bufferStyle]} />
          <Animated.View style={[{ height: TRACK_HEIGHT, backgroundColor: "#ffffff", borderRadius: 2, position: "absolute" }, fillStyle]} />
        </View>
        {thumbSize > 0 && (
          <Animated.View
            style={[
              {
                position: "absolute",
                width: thumbSize,
                height: thumbSize,
                borderRadius: thumbSize / 2,
                backgroundColor: "#ffffff",
              },
              thumbStyle,
            ]}
          />
        )}
      </View>
    </GestureDetector>
  );
}
