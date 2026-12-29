import { useState } from "react";
import TrackPlayer, {
  Event,
  State,
  useActiveTrack,
  useIsPlaying,
  useTrackPlayerEvents,
} from "react-native-track-player";
import { SPEED_STEPS, useSettings } from "@/hooks/useSettings";
import { usePodcastSpeeds } from "@/hooks/usePodcastSpeeds";

/** The player's own state slips from "error" back to "buffering", so remember the error. */
function usePlaybackFailed() {
  const [failed, setFailed] = useState(false);
  useTrackPlayerEvents(
    [Event.PlaybackError, Event.PlaybackActiveTrackChanged, Event.PlaybackState],
    (e) => {
      if (e.type === Event.PlaybackError) setFailed(true);
      else if (e.type === Event.PlaybackActiveTrackChanged || e.state === State.Playing) setFailed(false);
    },
  );
  return failed;
}

export function usePlayer() {
  const track = useActiveTrack();
  const failed = usePlaybackFailed();
  const playing = !!useIsPlaying().playing && !failed;
  const toggle = () =>
    failed ? TrackPlayer.retry() : playing ? TrackPlayer.pause() : TrackPlayer.play();
  return { track, playing, failed, toggle };
}

/** The speed for one show, falling back to the default in Settings. */
export function useSpeed(feedUrl: string) {
  const { settings, update } = useSettings();
  const { speeds, setSpeed } = usePodcastSpeeds();
  const speed = speeds[feedUrl] ?? settings.playbackSpeed;
  const cycle = () => {
    const next = SPEED_STEPS[(SPEED_STEPS.indexOf(speed) + 1) % SPEED_STEPS.length];
    if (feedUrl) setSpeed(feedUrl, next);
    else update({ playbackSpeed: next });
  };
  return { speed, cycle };
}
