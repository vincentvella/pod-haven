import { AddTrack } from "react-native-track-player";
import { episodes as episodesTable } from "@/db/schema";
import { useReverseChronologicalUnwatchedEpisodesWithPodcastInfo } from "@/db/hooks/episodes";
import { File, Paths } from "expo-file-system";
import { getFileExtension } from "@/services/fs/getFileExtension";

export type Episode = typeof episodesTable.$inferSelect;

export function convertItunesDuraitonToSeconds(itunesDuration: string) {
  // itunes duration is in the format of HH:MM:SS or MM:SS or SS
  // we need to account for the possibility of MM:SS or SS so check the length of the split
  const split = itunesDuration.split(":");
  if (split.length === 3) {
    return (
      parseInt(split[0], 10) * 3600 +
      parseInt(split[1], 10) * 60 +
      parseInt(split[2], 10)
    );
  } else if (split.length === 2) {
    return parseInt(split[0], 10) * 60 + parseInt(split[1], 10);
  } else {
    return parseInt(split[0], 10);
  }
}

export function convertItemsToTracks(
  items: ReturnType<
    typeof useReverseChronologicalUnwatchedEpisodesWithPodcastInfo
  >["data"],
): AddTrack[] {
  const results: AddTrack[] = [];
  for (const item of items) {
    const { episodes, podcasts } = item;
    if (!episodes.episodeId) continue;
    if (!episodes.enclosures || episodes.enclosures.length === 0) continue;
    const enclosureUrl = episodes.enclosures[0].url;
    const ext = getFileExtension(enclosureUrl);
    const file = new File(Paths.document, `${episodes.id}.${ext}`);
    results.push({
      id: episodes.episodeId,
      title: episodes.title ?? "",
      url: file.exists ? file.uri : enclosureUrl,
      artist: podcasts?.collectionName ?? "",
      artwork: podcasts?.artworkUrl600 ?? "",
      duration: convertItunesDuraitonToSeconds(episodes.itunes_duration ?? "00"),
      headers: { id: `${episodes.id}`, ext, feedUrl: podcasts?.feedUrl ?? "" },
    });
  }
  return results;
}
