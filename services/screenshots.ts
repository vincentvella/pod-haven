import { File } from "expo-file-system";
import { router, type Href } from "expo-router";
import { Settings } from "react-native";
import { removeEverything } from "@/api/podcasts";
import { db } from "@/db/db";
import { bookmarks, episodes, podcasts } from "@/db/schema";
import { playEpisodes } from "@/services/audio/play";
import { downloadedFile } from "@/services/downloads/downloads";
import { EPISODES, HOUR, SHOWS, SPOTS } from "@/services/sampleShows";

/** The `screenshots` build profile: made-up shows with our own covers, and nothing from the network. */
export const SCREENSHOTS = process.env.EXPO_PUBLIC_STORE_SCREENSHOTS === "1";

const WAV_RATE = 8000;
/** Silence as long as the episode, so the player shows a real length and place. */
function writeSilence(file: File, seconds: number) {
  const size = WAV_RATE * seconds;
  const bytes = new Uint8Array(44 + size).fill(128);
  const header = new DataView(bytes.buffer);
  const text = (at: number, value: string) => [...value].forEach((c, i) => header.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  header.setUint32(4, 36 + size, true);
  text(8, "WAVEfmt ");
  header.setUint32(16, 16, true);
  header.setUint16(20, 1, true);
  header.setUint16(22, 1, true);
  header.setUint32(24, WAV_RATE, true);
  header.setUint32(28, WAV_RATE, true);
  header.setUint16(32, 1, true);
  header.setUint16(34, 8, true);
  text(36, "data");
  header.setUint32(40, size, true);
  file.write(bytes);
}

/** Fills the library, starts the first episode and opens the screen given as `-route` at launch. */
export async function showDemoLibrary() {
  const now = Date.now();
  removeEverything();
  db.insert(podcasts).values(SHOWS.map(({ name, host, folder, art }, i) => ({
    id: i + 1, collectionName: name, artistName: host, folder, artworkUrl600: art, feedUrl: `https://example.com/${i + 1}.xml`,
  }))).run();
  db.insert(episodes).values(EPISODES.map((e, i) => ({
    id: i + 1, episodeId: String(i + 1), podcastId: e.show + 1, title: e.title, description: e.about,
    created: now - e.ago, itunes_duration: String(e.minutes * 60), progress: Math.round((e.at ?? 0) * e.minutes * 60),
    listened: e.state === "listened", dismissed: e.state === "dismissed", listenedAt: e.state === "listened" ? now - e.ago + 9 * HOUR : null,
    enclosures: [{ url: `https://example.com/${i + 1}.wav`, type: "audio/wav", length: "0" }],
    chaptersUrl: "https://example.com/chapters.json", transcriptUrl: "https://example.com/transcript.vtt",
  }))).run();
  db.insert(bookmarks).values(SPOTS.map(([episode, minute, label], i) => ({
    episodeId: String(episode), episodeDbId: episode, position: minute * 60, label, createdAt: now - i * HOUR, syncId: String(i),
  }))).run();

  const first = { ...EPISODES[0], url: "https://example.com/1.wav" };
  const file = downloadedFile(1, first.url);
  if (!file.exists) writeSilence(file, first.minutes * 60);
  await playEpisodes([{
    episodes: { id: 1, title: first.title, itunes_duration: String(first.minutes * 60), enclosures: [{ url: first.url }] },
    podcasts: { collectionName: SHOWS[0].name, artworkUrl600: SHOWS[0].art, feedUrl: "https://example.com/1.xml" },
  }]);

  const route: unknown = Settings.get("route");
  if (typeof route === "string" && route.startsWith("/")) router.navigate(route as Href);
}
