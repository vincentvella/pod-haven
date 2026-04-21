import { Slot } from "expo-router";
import { View } from "react-native";
import TrackPlayerStatusBar from "@/services/audio/TrackPlayerStatusBar";
import { VideoPlayer, isVideoEnclosure } from "@/services/audio/VideoPlayer";
import { useState } from "react";

type VideoState = {
  uri: string;
  episodeId: string;
  dbId: string;
  title: string;
  artist: string;
  savedProgress?: number;
} | null;

export type PlayVideoFn = (state: NonNullable<VideoState>) => void;

import { createContext, useContext } from "react";
export const VideoContext = createContext<{ playVideo: PlayVideoFn }>({
  playVideo: () => {},
});
export function useVideoContext() { return useContext(VideoContext); }

export default function YourQueueLayout() {
  const [video, setVideo] = useState<VideoState>(null);

  return (
    <VideoContext.Provider value={{ playVideo: setVideo }}>
      <View style={{ flex: 1 }}>
        <Slot />
        <TrackPlayerStatusBar />
        {video && (
          <VideoPlayer
            {...video}
            onClose={() => setVideo(null)}
          />
        )}
      </View>
    </VideoContext.Provider>
  );
}
