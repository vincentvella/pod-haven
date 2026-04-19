import TrackPlayer, { Event } from "react-native-track-player";
import { markEpisodeAsListened, saveEpisodeProgress } from "./progressHandlers";
import { deleteAsync, documentDirectory, getInfoAsync } from "expo-file-system";

const PROGRESS_SAVE_INTERVAL_MS = 15_000;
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
    if (track && position > 0) {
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
      if (!lastTrack) {
        return;
      }
      if (Math.ceil(lastPosition) >= (lastTrack.duration ?? 0)) {
        await markEpisodeAsListened(lastTrack.id);
        const filePath = `${documentDirectory}${lastTrack.headers?.id}.${lastTrack.headers?.ext}`;
        const { exists } = await getInfoAsync(filePath);
        if (exists) await deleteAsync(filePath);
      } else {
        if (lastPosition !== 0) {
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
      if (track && Math.floor(position) > 0) {
        lastProgressSaveTime = Date.now();
        await saveEpisodeProgress(track.id, Math.floor(position));
      }
    },
  );
};
