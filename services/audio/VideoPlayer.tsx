import { useVideoPlayer, VideoView } from "expo-video";
import { useEffect, useRef } from "react";
import { View, useWindowDimensions } from "react-native";
import { Text } from "@/components/Text";
import { Pressable } from "@/components/Pressable";
import { TabBarIcon } from "@/components/navigation/TabBarIcon";
import TrackPlayer from "react-native-track-player";
import { saveEpisodeProgress } from "./progressHandlers";
import { markEpisodeAsListened } from "./progressHandlers";
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from "react-native-reanimated";
import { spring } from "@/constants/springs";

type Props = {
  uri: string;
  episodeId: string;
  dbId: string;
  title: string;
  artist: string;
  savedProgress?: number;
  onClose: () => void;
};

export function VideoPlayer({ uri, episodeId, dbId, title, artist, savedProgress, onClose }: Props) {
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
        }
      }
    });
    return () => sub.remove();
  }, [player, episodeId]);

  useEffect(() => {
    const sub = player.addListener("statusChange", async ({ status }) => {
      if (status === "idle" && player.currentTime > 0) {
        await markEpisodeAsListened(episodeId);
      }
    });
    return () => sub.remove();
  }, [player, episodeId]);

  const videoHeight = width * (9 / 16);

  return (
    <View
      style={{ position: "absolute", bottom: 8, left: 8, right: 8, zIndex: 20 }}
      className="bg-slate-900 rounded-2xl overflow-hidden border border-slate-700"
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
        <Pressable
          activeScale={0.85}
          hitSlop={12}
          onPress={() => {
            player.pause();
            onClose();
          }}
        >
          <TabBarIcon name="close-circle" color="#9ca3af" size={28} />
        </Pressable>
      </View>
    </View>
  );
}

export function isVideoEnclosure(type: string | undefined) {
  return type?.startsWith("video/") ?? false;
}
