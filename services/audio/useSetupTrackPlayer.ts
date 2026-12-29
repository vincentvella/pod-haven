import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
} from "react-native-track-player";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { useSettings } from "@/hooks/useSettings";

function updateOptions(skipInterval: number) {
  return TrackPlayer.updateOptions({
    progressUpdateEventInterval: 1,
    capabilities: [
      Capability.Play,
      Capability.Pause,
      Capability.SkipToNext,
      Capability.SkipToPrevious,
      Capability.Stop,
      Capability.SeekTo,
      Capability.JumpForward,
      Capability.JumpBackward,
    ],
    forwardJumpInterval: skipInterval,
    backwardJumpInterval: skipInterval,
    notificationCapabilities: [
      Capability.Play,
      Capability.Pause,
      Capability.SkipToNext,
      Capability.SkipToPrevious,
      Capability.SeekTo,
    ],
    android: {
      appKilledPlaybackBehavior: AppKilledPlaybackBehavior.ContinuePlayback,
    },
  });
}

function useSetupTrackPlayer() {
  const [ready, setReady] = useState(false);
  const { settings } = useSettings();

  useEffect(() => {
    TrackPlayer.setupPlayer({
      // On iOS the player would resume even when the listener had paused it: see PlaybackService
      autoHandleInterruptions: Platform.OS === "android",
    })
      // Without a player the library still works, so never keep the app from opening
      .catch((e) => console.warn("[player] setup failed", e))
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) updateOptions(settings.skipInterval).catch(() => {});
  }, [ready, settings.skipInterval]);

  return ready;
}

export default useSetupTrackPlayer;
