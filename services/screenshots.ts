import { File } from "expo-file-system";
import { router, type Href } from "expo-router";
import { Settings } from "react-native";
import { removeEverything } from "@/api/podcasts";
import { db } from "@/db/db";
import { bookmarks, episodes, podcasts } from "@/db/schema";
import { playEpisodes } from "@/services/audio/play";
import { downloadedFile } from "@/services/downloads/downloads";

/** The `screenshots` build profile: made-up shows with our own covers, and nothing from the network. */
export const SCREENSHOTS = process.env.EXPO_PUBLIC_STORE_SCREENSHOTS === "1";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;

const cover = (background: string, art: string) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="600" height="600"><rect width="200" height="200" fill="${background}"/>${art}</svg>`,
  );

const SHOWS: { name: string; host: string; folder?: string; art: string }[] = [
  {
    name: "Slow Trains North", host: "Ines Halloran", folder: "Weekend",
    art: cover("#f2dcb3", '<circle cx="146" cy="58" r="26" fill="#e2703a"/><path d="M0 128 L52 74 L96 118 L132 88 L200 142 V200 H0Z" fill="#7a9a83"/><path d="M0 156 H200 V200 H0Z" fill="#2f4a44"/><path d="M28 134 H150 Q172 134 176 156 H28Z" fill="#b8432f"/><path d="M42 141 H58 V150 H42Z M70 141 H86 V150 H70Z M98 141 H114 V150 H98Z M126 141 H142 V150 H126Z" fill="#f2dcb3"/>'),
  },
  {
    name: "Soup for Supper", host: "Dov and Marisol Pike", folder: "Kitchen",
    art: cover("#c8452f", '<path d="M36 100 H164 Q160 160 100 160 Q40 160 36 100Z" fill="#f6ead2"/><ellipse cx="100" cy="100" rx="64" ry="14" fill="#efb03c"/><path d="M76 76 Q66 62 76 50 T76 26 M100 76 Q90 62 100 50 T100 26 M124 76 Q114 62 124 50 T124 26" stroke="#f6ead2" stroke-width="7" fill="none" stroke-linecap="round"/>'),
  },
  {
    name: "Tidepool Field Notes", host: "Dr. Amara Quist", folder: "Commute",
    art: cover("#0f5563", '<circle cx="100" cy="104" r="66" fill="#1b7d86"/><circle cx="100" cy="104" r="46" fill="#4fb3ab"/><path d="M100 66 L110 92 L138 92 L116 109 L124 136 L100 120 L76 136 L84 109 L62 92 L90 92Z" fill="#f39b6d"/>'),
  },
  {
    name: "The Small Repairs Club", host: "Benedikt Osei", folder: "Weekend",
    art: cover("#e9b949", '<path d="M88 40 H112 V118 H88Z" fill="#8a4b2a"/><path d="M52 34 H132 Q150 34 152 58 H52Z" fill="#39424e"/><circle cx="62" cy="150" r="13" fill="#39424e"/><circle cx="100" cy="150" r="13" fill="#39424e"/><circle cx="138" cy="150" r="13" fill="#39424e"/>'),
  },
  {
    name: "Moths After Dark", host: "Juniper Vale", folder: "Bedtime",
    art: cover("#2a2547", '<circle cx="100" cy="92" r="58" fill="#f4d58d"/><path d="M100 86 Q58 46 46 84 Q42 116 100 116 Q158 116 154 84 Q142 46 100 86Z" fill="#6d5f99"/><path d="M100 112 Q74 112 70 138 Q88 146 100 120 Q112 146 130 138 Q126 112 100 112Z" fill="#8c7dbb"/><path d="M96 78 H104 V136 H96Z" fill="#2a2547"/>'),
  },
  {
    name: "Paper Maps Only", host: "Theo Brandt", folder: "Commute",
    art: cover("#dfe5d3", '<path d="M30 52 L77 38 V148 L30 162Z" fill="#9dba8f"/><path d="M77 38 L123 52 V162 L77 148Z" fill="#7ea57c"/><path d="M123 52 L170 38 V148 L123 162Z" fill="#9dba8f"/><path d="M44 134 Q70 84 100 104 T152 66" stroke="#c4412b" stroke-width="6" fill="none" stroke-dasharray="11 9"/><circle cx="152" cy="66" r="9" fill="#c4412b"/>'),
  },
  {
    name: "Letters to a Lighthouse", host: "Saoirse Lund", folder: "Bedtime",
    art: cover("#a9cfd8", '<path d="M0 150 Q50 134 100 150 T200 150 V200 H0Z" fill="#2c6170"/><path d="M84 66 H116 L126 156 H74Z" fill="#faf4e6"/><path d="M81 92 H119 L122 114 H78Z" fill="#d1492e"/><path d="M82 44 H118 V66 H82Z" fill="#26404a"/><path d="M118 48 L200 26 V80 L118 62Z" fill="#fbe5a0"/>'),
  },
  {
    name: "Seventh Inning Sandwich", host: "Ray and Coco Dunmore", folder: "Commute",
    art: cover("#3c7a4e", '<path d="M100 38 L162 100 L100 162 L38 100Z" fill="#cf9a5e"/><path d="M100 64 L136 100 L100 136 L64 100Z" fill="#3c7a4e"/><path d="M100 28 L110 38 L100 48 L90 38Z M162 90 L172 100 L162 110 L152 100Z M100 152 L110 162 L100 172 L90 162Z M38 90 L48 100 L38 110 L28 100Z" fill="#fbf6ea"/><circle cx="100" cy="100" r="13" fill="#fbf6ea"/>'),
  },
  {
    name: "Bricks Without Straw", host: "Lucian Adeyemi",
    art: cover("#f0e4d4", '<path d="M24 48 H92 V78 H24Z M100 48 H176 V78 H100Z M24 86 H58 V116 H24Z M66 86 H134 V116 H66Z M142 86 H176 V116 H142Z M24 124 H92 V154 H24Z" fill="#b5573a"/><path d="M100 124 H176 V154 H100Z" fill="#e0a184"/>'),
  },
  {
    name: "A Week of Rain", host: "Nadia Ferreira", folder: "Bedtime",
    art: cover("#46617d", '<path d="M36 104 Q40 44 100 44 Q160 44 164 104 Q148 92 132 104 Q116 92 100 104 Q84 92 68 104 Q52 92 36 104Z" fill="#f0c04f"/><path d="M100 100 V150 Q100 164 86 164 Q74 164 74 152" stroke="#f7f1e3" stroke-width="7" fill="none" stroke-linecap="round"/><path d="M34 20 V34 M82 12 V26 M128 14 V28 M172 24 V38 M24 134 V148 M178 130 V144" stroke="#a9c1d6" stroke-width="6" stroke-linecap="round"/>'),
  },
];

type Made = { show: number; title: string; about: string; minutes: number; ago: number; state?: "listened" | "dismissed"; at?: number };

const EPISODES: Made[] = [
  { show: 0, title: "The night train to Narvik", about: "Eighteen hours, two dining cars and one very patient conductor. Ines rides the northernmost line she could find.", minutes: 47, ago: 5 * HOUR, at: 0.38 },
  { show: 1, title: "What to do with a glut of leeks", about: "Marisol makes the case for burning them. Dov disagrees, until he tastes it.", minutes: 34, ago: 9 * HOUR },
  { show: 2, title: "The anemone that moved house", about: "They look rooted to the spot. Amara spent three weeks proving one of them isn't.", minutes: 28, ago: 1 * DAY, at: 0.62 },
  { show: 4, title: "Leaving the porch light on", about: "Why a bright bulb is bad news for a moth, and what Juniper planted instead.", minutes: 41, ago: 1.3 * DAY },
  { show: 3, title: "A chair with three good legs", about: "Benedikt talks a listener through a repair that needs glue, a clamp and one free afternoon.", minutes: 52, ago: 2 * DAY },
  { show: 6, title: "Dear keeper, it's foggy again", about: "A bundle of letters from 1911, read in the kitchen where they were written.", minutes: 26, ago: 3 * DAY },
  { show: 5, title: "Lost on purpose", about: "Theo hands the map to a nine-year-old and agrees to follow her directions all day.", minutes: 39, ago: 4 * DAY },
  { show: 9, title: "Tuesday: drizzle, then more", about: "Six minutes of weather and an hour of company.", minutes: 63, ago: 5 * DAY },
  { show: 0, title: "Breakfast at a request stop", about: "Wave, or it won't stop. Ines meets the people who still use the smallest station on the line.", minutes: 44, ago: 7 * DAY, state: "listened" },
  { show: 0, title: "A timetable from 1926", about: "Most of these trains are gone. Two of them still leave at the same minute.", minutes: 51, ago: 14 * DAY, state: "listened" },
  { show: 0, title: "Snow on the points", about: "The crew who keep a mountain railway open, and the shovel they won't replace.", minutes: 38, ago: 21 * DAY, state: "dismissed" },
  { show: 0, title: "The slowest express in Europe", about: "It averages 29 kilometers an hour, and nobody on board wants it to hurry.", minutes: 49, ago: 28 * DAY, state: "dismissed" },
  { show: 7, title: "Rain delay reubens", about: "Three hours, no baseball, and a very good sandwich.", minutes: 57, ago: 3 * DAY, state: "listened" },
  { show: 2, title: "Counting limpets by torchlight", about: "The lowest tide of the year came at 4 a.m.", minutes: 31, ago: 8 * DAY, state: "listened" },
  { show: 8, title: "The kiln that wouldn't cool", about: "A brickworks closes, and the fire takes its time.", minutes: 46, ago: 9 * DAY, state: "listened" },
  { show: 1, title: "Broth, slowly", about: "One pot and a whole Sunday.", minutes: 29, ago: 10 * DAY, state: "listened" },
  { show: 4, title: "The sheet and the lantern", about: "How to meet forty species in your own garden.", minutes: 36, ago: 12 * DAY, state: "listened" },
  { show: 5, title: "Folding it back up", about: "A cartographer finally explains.", minutes: 33, ago: 13 * DAY, state: "listened" },
];

const SPOTS: [episode: number, minute: number, label: string][] = [
  [1, 12, "The view after the long tunnel"],
  [3, 9, "How anemones let go"],
  [5, 31, "Which glue to buy"],
  [4, 22, "Plants that moths like"],
];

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
