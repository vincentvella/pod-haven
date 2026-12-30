import TrackPlayer from "react-native-track-player";
import { Alert } from "react-native";
import { analytics } from "@/services/analytics/analytics";
import { convertItemsToTracks, PlayableRow } from "./convertEpisodesToTracks";
import { getResumePosition } from "./progressHandlers";

/** Plays the first episode, from where it was left unless a position is given, and queues the rest. */
export async function playEpisodes(rows: PlayableRow[], position?: number) {
  const tracks = convertItemsToTracks(rows);
  const first = rows[0]?.episodes;
  if (!first || tracks[0]?.id !== String(first.id)) {
    Alert.alert("Nothing to play", "The podcast's feed doesn't include an audio file for this episode.");
    return;
  }
  const startAt = position ?? getResumePosition(first.id);
  await TrackPlayer.reset();
  await TrackPlayer.add(tracks);
  if (startAt > 0) await TrackPlayer.seekTo(startAt);
  await TrackPlayer.play();
  analytics?.capture("episode played", {});
}

/** Adds an episode to the end of what's playing, unless it is already there. */
export async function addToUpNext(row: PlayableRow) {
  const queue = await TrackPlayer.getQueue();
  await TrackPlayer.add(convertItemsToTracks([row]).filter((t) => !queue.some((q) => q.id === t.id)));
}
