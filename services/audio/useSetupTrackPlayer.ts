import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
} from "react-native-track-player";
import { useEffect, useState } from "react";

function useSetupTrackPlayer() {
  const [initializedTrackPlayer, setInitializedTrackPlayer] = useState(false);
  useEffect(() => {
    if (!initializedTrackPlayer) {
      TrackPlayer.setupPlayer({
        autoHandleInterruptions: true,
      }).then(() => {
        TrackPlayer.updateOptions({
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
          compactCapabilities: [
            Capability.Play,
            Capability.Pause,
            Capability.SkipToNext,
          ],
          forwardJumpInterval: 30,
          backwardJumpInterval: 15,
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
        }).then(() => {
          setInitializedTrackPlayer(true);
        });
      });
    }
  }, [initializedTrackPlayer]);
  return initializedTrackPlayer;
}

export default useSetupTrackPlayer;
