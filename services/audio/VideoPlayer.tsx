import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useRef } from "react";
import { View, useWindowDimensions } from "react-native";
import { Text } from "@/components/Text";
import { IconButton } from "@/components/IconButton";
import TrackPlayer from "react-native-track-player";
import { markEpisodeAsListened, saveEpisodeProgress, sharePosition } from "./progressHandlers";

type Props = {
  uri: string;
  episodeId: number;
  title: string;
  artist: string;
  savedProgress?: number;
  onClose: () => void;
};

export function VideoPlayer({ uri, episodeId, title, artist, savedProgress, onClose }: Props) {
  const { width } = useWindowDimensions();
  const player = useVideoPlayer(uri, (p) => {
    p.play();
    if (savedProgress) p.currentTime = savedProgress;
  });

  const lastSavedRef = useRef(0);

  useEffect(() => {
    const sub = player.addListener("playingChange", async ({ isPlaying }) => {
      if (!isPlaying) {
        const pos = Math.floor(player.currentTime);
        if (pos > 0 && pos !== lastSavedRef.current) {
          lastSavedRef.current = pos;
          await saveEpisodeProgress(episodeId, pos);
          sharePosition(episodeId);
        }
      }
    });
    return () => sub.remove();
  }, [player, episodeId]);

  useEffect(() => {
    const sub = player.addListener("playToEnd", () => {
      markEpisodeAsListened(episodeId);
    });
    return () => sub.remove();
  }, [player, episodeId]);

  const videoHeight = width * (9 / 16);

  return (
    <View
      style={{ position: "absolute", bottom: 8, left: 8, right: 8, zIndex: 20 }}
      className="bg-card rounded-2xl overflow-hidden border border-line"
    >
      <VideoView
        player={player}
        style={{ width: width - 16, height: videoHeight }}
        contentFit="contain"
        nativeControls
      />
      <View className="px-4 py-3 flex-row items-center gap-3">
        <View className="flex-1 gap-0.5">
          <Text type="title" numberOfLines={1}>{title}</Text>
          <Text type="subtitle" numberOfLines={1}>{artist}</Text>
        </View>
        <IconButton icon="close" label="Close video" onPress={() => { player.pause(); onClose(); }} />
      </View>
    </View>
  );
}

export function isVideoEnclosure(type: string | undefined) {
  return type?.startsWith("video/") ?? false;
}
