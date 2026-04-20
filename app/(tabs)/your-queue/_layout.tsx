import { Slot } from "expo-router";
import { View } from "react-native";
import TrackPlayerStatusBar from "@/services/audio/TrackPlayerStatusBar";

export default function YourQueueLayout() {
  return (
    <View style={{ flex: 1 }}>
      <Slot />
      <TrackPlayerStatusBar />
    </View>
  );
}
