import React from "react";
import { View, useWindowDimensions } from "react-native";
import Scrubber from "./Scrubber";

export default function ProgressBar({
  progress,
  duration,
}: {
  progress: number;
  duration: number;
}) {
  const { width } = useWindowDimensions();
  const ratio = duration > 0 ? Math.max(0, Math.min(1, progress / duration)) : 0;

  return (
    <View className="flex-row items-center justify-center w-full">
      <Scrubber
        width={width * 0.9}
        progress={ratio}
        tapActive={false}
        thumbSize={0}
      />
    </View>
  );
}
