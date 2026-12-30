import { AppState, Platform } from "react-native";
import TrackPlayer, { Event, Track } from "react-native-track-player";
import { getResumePosition, markEpisodeAsListened, saveEpisodeProgress, sharePosition } from "./progressHandlers";
import { sleepsAtEnd } from "./sleepTimer";
import { isFinished } from "./isFinished";
import { analytics } from "@/services/analytics/analytics";
import { removeDownload } from "@/services/downloads/downloads";
import { getSettings } from "@/hooks/useSettings";
import { getPodcastSpeed } from "@/hooks/usePodcastSpeeds";

// Taken from the player's own events, which arrive in order. Asking the player which track is
// active can answer with the next one, and save this position against the wrong episode.
let active: Track | undefined;
let duration: number | undefined;
let resuming = false;
let finishedId: string | undefined;
let sharedAt = 0;

const SHARE_EVERY_MS = 5 * 60 * 1000;

function share() {
  if (!active || finishedId === active.id) return;
  sharedAt = Date.now();
  sharePosition(Number(active.id));
}

async function finish(track: Track) {
  if (finishedId === track.id) return;
  finishedId = track.id;
  await markEpisodeAsListened(Number(track.id));
  analytics?.capture("episode finished", {});
  if (track.sourceUrl) removeDownload(Number(track.id), track.sourceUrl);
}

/** After a call or Siri, carries on only if the interruption is what stopped playback. */
function handleInterruptions() {
  let willPlay = false;
  let stoppedAt = 0;
  let interrupted = false;
  TrackPlayer.addEventListener(Event.PlaybackPlayWhenReadyChanged, ({ playWhenReady }) => {
    if (willPlay && !playWhenReady) stoppedAt = Date.now();
    willPlay = playWhenReady;
  });
  TrackPlayer.addEventListener(Event.RemoteDuck, async ({ paused, permanent }) => {
    if (permanent) {
      interrupted = false;
    } else if (paused) {
      // iOS may already have stopped the player by the time it reports the interruption
      interrupted = willPlay || Date.now() - stoppedAt < 1000;
      await TrackPlayer.pause();
    } else if (interrupted) {
      interrupted = false;
      await TrackPlayer.play();
    }
  });
}

module.exports = async function () {
  TrackPlayer.addEventListener(Event.RemotePlay, () => TrackPlayer.play());
  TrackPlayer.addEventListener(Event.RemoteStop, () => TrackPlayer.stop());
  TrackPlayer.addEventListener(Event.RemotePause, () => TrackPlayer.pause());
  TrackPlayer.addEventListener(Event.RemoteNext, () => TrackPlayer.skipToNext());
  TrackPlayer.addEventListener(Event.RemotePrevious, () => TrackPlayer.skipToPrevious());
  TrackPlayer.addEventListener(Event.RemoteJumpForward, ({ interval }) => TrackPlayer.seekBy(interval));
  TrackPlayer.addEventListener(Event.RemoteJumpBackward, ({ interval }) => TrackPlayer.seekBy(-interval));
  TrackPlayer.addEventListener(Event.RemoteSeek, ({ position }) => TrackPlayer.seekTo(position));

  if (Platform.OS === "ios") handleInterruptions();

  // Other devices hear about a place when listening stops here, and now and then in between
  TrackPlayer.addEventListener(Event.PlaybackPlayWhenReadyChanged, ({ playWhenReady }) => {
    if (playWhenReady) sharedAt = Date.now();
    else share();
  });
  AppState.addEventListener("change", (state) => {
    if (state === "background") share();
  });

  TrackPlayer.addEventListener(
    Event.PlaybackActiveTrackChanged,
    async ({ track, lastTrack, lastPosition }) => {
      const lastDuration = duration ?? lastTrack?.duration;
      active = track;
      duration = undefined;
      if (track && track.id !== finishedId) finishedId = undefined;
      resuming = !!track && !!lastTrack;

      try {
        const { playbackSpeed, autoAdvance } = await getSettings();
        if (lastTrack?.id) {
          if (isFinished(lastPosition, lastDuration)) {
            const sleep = sleepsAtEnd();
            if (track && (sleep || !autoAdvance)) await TrackPlayer.pause();
            await finish(lastTrack);
          } else if (lastPosition > 0) {
            await saveEpisodeProgress(Number(lastTrack.id), lastPosition);
            sharePosition(Number(lastTrack.id));
          }
        }
        if (!track) return;
        // Moving on inside the queue; playEpisodes() sets the position when it starts one
        if (lastTrack) {
          const position = getResumePosition(Number(track.id));
          if (position > 0) await TrackPlayer.seekTo(position);
        }
        await TrackPlayer.setRate(await getPodcastSpeed(track.feedUrl ?? "", playbackSpeed));
      } finally {
        if (active === track) resuming = false;
      }
    },
  );

  TrackPlayer.addEventListener(Event.PlaybackQueueEnded, async ({ position }) => {
    if (!active || !isFinished(position, duration ?? active.duration)) return;
    sleepsAtEnd();
    await finish(active);
  });

  TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, async (e) => {
    if (e.duration > 0) duration = e.duration;
    if (!active?.id || resuming || finishedId === active.id || e.position < 1) return;
    await saveEpisodeProgress(Number(active.id), e.position);
    if (Date.now() - sharedAt > SHARE_EVERY_MS) share();
  });
};
