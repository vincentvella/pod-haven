import { createContext, useContext, useState } from "react";
import { View } from "react-native";
import { Slot } from "expo-router";
import TrackPlayer from "react-native-track-player";
import { VideoPlayer } from "@/services/audio/VideoPlayer";

type Video = {
  uri: string;
  episodeId: number;
  title: string;
  artist: string;
  savedProgress?: number;
};

const VideoContext = createContext<{ playVideo: (video: Video) => void }>({ playVideo: () => {} });

export function useVideoContext() {
  return useContext(VideoContext);
}

export default function YourQueueLayout() {
  const [video, setVideo] = useState<Video | null>(null);
  const playVideo = (next: Video) => {
    TrackPlayer.pause();
    setVideo(next);
  };
  return (
    <VideoContext.Provider value={{ playVideo }}>
      <View className="flex-1 bg-page">
        <Slot />
        {video && <VideoPlayer key={video.episodeId} {...video} onClose={() => setVideo(null)} />}
      </View>
    </VideoContext.Provider>
  );
}
