import { AddTrack } from "react-native-track-player";
import { downloadedFile } from "@/services/downloads/downloads";

/** HH:MM:SS, MM:SS or SS. Returns 0 when the feed leaves it out or writes something else. */
export function convertItunesDuraitonToSeconds(itunesDuration: string) {
  const seconds = itunesDuration
    .split(":")
    .reduce((total, part) => total * 60 + parseInt(part, 10), 0);
  return Number.isFinite(seconds) ? seconds : 0;
}

export type PlayableRow = {
  episodes: {
    id: number;
    title: string | null;
    itunes_duration: string | null;
    enclosures: { url: string }[] | null;
  };
  podcasts: {
    collectionName: string | null;
    artworkUrl600: string | null;
    feedUrl: string | null;
  } | null;
};

export function convertItemsToTracks(items: PlayableRow[]): AddTrack[] {
  return items.flatMap(({ episodes, podcasts }) => {
    const url = episodes.enclosures?.[0]?.url;
    if (!url) return [];
    const file = downloadedFile(episodes.id, url);
    return {
      id: String(episodes.id),
      title: episodes.title ?? "",
      url: file.exists ? file.uri : url,
      artist: podcasts?.collectionName ?? "",
      artwork: podcasts?.artworkUrl600 || undefined,
      duration: convertItunesDuraitonToSeconds(episodes.itunes_duration ?? "0"),
      feedUrl: podcasts?.feedUrl ?? "",
      sourceUrl: url,
    };
  });
}
