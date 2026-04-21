import TrackPlayer, { Event } from "react-native-track-player";
import { markEpisodeAsListened, saveEpisodeProgress } from "./progressHandlers";
import { File, Paths } from "expo-file-system";
import * as FileSystem from "expo-file-system/legacy";
import type { AppSettings } from "@/hooks/useSettings";

const SETTINGS_PATH = FileSystem.documentDirectory + "settings.json";
const PODCAST_SPEEDS_PATH = FileSystem.documentDirectory + "podcast-speeds.json";
const SETTINGS_DEFAULTS = { playbackSpeed: 1, autoAdvance: true };

async function readSettings(): Promise<Pick<AppSettings, "playbackSpeed" | "autoAdvance">> {
  try {
    const info = await FileSystem.getInfoAsync(SETTINGS_PATH);
    if (info.exists) {
      const raw = await FileSystem.readAsStringAsync(SETTINGS_PATH);
      return { ...SETTINGS_DEFAULTS, ...(JSON.parse(raw) as Partial<AppSettings>) };
    }
  } catch {}
  return SETTINGS_DEFAULTS;
}

async function resolveSpeed(feedUrl: string | undefined, defaultSpeed: number): Promise<number> {
  if (!feedUrl) return defaultSpeed;
  try {
    const info = await FileSystem.getInfoAsync(PODCAST_SPEEDS_PATH);
    if (info.exists) {
      const map = JSON.parse(await FileSystem.readAsStringAsync(PODCAST_SPEEDS_PATH)) as Record<string, number>;
      return map[feedUrl] ?? defaultSpeed;
    }
  } catch {}
  return defaultSpeed;
}

const PROGRESS_SAVE_INTERVAL_MS = 1_000;
let lastProgressSaveTime = 0;

module.exports = async function () {
  TrackPlayer.addEventListener(
    Event.RemotePlay,
    async () => await TrackPlayer.play(),
  );
  TrackPlayer.addEventListener(
    Event.RemoteStop,
    async () => await TrackPlayer.stop(),
  );
  TrackPlayer.addEventListener(Event.RemotePause, async () => {
    await TrackPlayer.pause();
    const [track, position] = await Promise.all([
      TrackPlayer.getActiveTrack(),
      TrackPlayer.getPosition(),
    ]);
    if (track?.id && position > 0) {
      lastProgressSaveTime = Date.now();
      await saveEpisodeProgress(track.id, Math.floor(position));
    }
  });
  TrackPlayer.addEventListener(
    Event.RemoteNext,
    async () => await TrackPlayer.skipToNext(),
  );
  TrackPlayer.addEventListener(
    Event.RemotePrevious,
    async () => await TrackPlayer.skipToPrevious(),
  );
  TrackPlayer.addEventListener(
    Event.RemoteJumpForward,
    async ({ interval }) => await TrackPlayer.seekBy(interval),
  );
  TrackPlayer.addEventListener(
    Event.RemoteJumpBackward,
    async ({ interval }) => await TrackPlayer.seekBy(-interval),
  );
  TrackPlayer.addEventListener(
    Event.RemoteSeek,
    async ({ position }) => await TrackPlayer.seekTo(position),
  );
  TrackPlayer.addEventListener(
    Event.RemoteDuck,
    async ({ paused, permanent }) => {
      if (permanent) {
        await TrackPlayer.stop();
        return;
      }
      if (paused) {
        await TrackPlayer.pause();
      } else {
        await TrackPlayer.play();
      }
    },
  );

  TrackPlayer.addEventListener(
    Event.PlaybackActiveTrackChanged,
    async ({ lastTrack, lastPosition }) => {
      const { playbackSpeed, autoAdvance } = await readSettings();
      // track.headers.feedUrl is set when adding tracks
      const feedUrl = (await TrackPlayer.getActiveTrack())?.headers?.feedUrl as string | undefined;
      const rate = await resolveSpeed(feedUrl, playbackSpeed);
      await TrackPlayer.setRate(rate);

      if (!lastTrack) return;

      const finished = Math.ceil(lastPosition) >= (lastTrack.duration ?? 0);
      if (finished) {
        if (lastTrack.id) await markEpisodeAsListened(lastTrack.id);
        const file = new File(Paths.document, `${lastTrack.headers?.id}.${lastTrack.headers?.ext}`);
        if (file.exists) file.delete();
        if (!autoAdvance) await TrackPlayer.pause();
      } else {
        if (lastTrack.id && lastPosition !== 0) {
          await saveEpisodeProgress(lastTrack.id, lastPosition);
        }
      }
    },
  );

  TrackPlayer.addEventListener(
    Event.PlaybackProgressUpdated,
    async ({ position }) => {
      if (Date.now() - lastProgressSaveTime < PROGRESS_SAVE_INTERVAL_MS) return;
      const track = await TrackPlayer.getActiveTrack();
      if (track?.id && Math.floor(position) > 0) {
        lastProgressSaveTime = Date.now();
        await saveEpisodeProgress(track.id, Math.floor(position));
      }
    },
  );
};
