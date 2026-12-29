import { db } from "@/db/db";
import { episodes, podcasts } from "@/db/schema";
import { and, eq, ne, or, isNull } from "drizzle-orm";
import { deviceId, record } from "@/sync/account";
import { feedKey } from "@/sync/rules";

// All of these take the episode's row id. The feed's own id is not unique across podcasts.

/** An episode and what the other devices know it by. */
function find(id: number) {
  const row = db
    .select({ episode: episodes, feedUrl: podcasts.feedUrl })
    .from(episodes)
    .innerJoin(podcasts, eq(episodes.podcastId, podcasts.id))
    .where(eq(episodes.id, id))
    .get();
  if (!row?.feedUrl || !row.episode.episodeId) return null;
  return { ...row.episode, key: { feed: feedKey(row.feedUrl), episode: row.episode.episodeId } };
}

function recordState(id: number, state: "queued" | "listened" | "dismissed", at: number) {
  const episode = find(id);
  if (episode) record({ type: "state", feed: episode.key.feed, episodes: [{ episode: episode.key.episode, state, at }] });
}

export async function markEpisodeAsListened(id: number) {
  const now = Date.now();
  recordState(id, "listened", now);
  await db.update(episodes).set({ listened: true, listenedAt: now }).where(eq(episodes.id, id));
}

export async function saveEpisodeProgress(id: number, position: number) {
  const progress = Math.floor(position);
  await db
    .update(episodes)
    .set({ progress, progressAt: Date.now() })
    // A paused player repeating itself is not news
    .where(and(eq(episodes.id, id), or(ne(episodes.progress, progress), isNull(episodes.progress))));
}

const shared = new Map<number, number>();

/** Tells the other devices how far this episode is. Every second would be far too often. */
export function sharePosition(id: number) {
  const episode = find(id);
  if (!episode?.progressAt || shared.get(id) === episode.progressAt) return;
  shared.set(id, episode.progressAt);
  record({
    type: "position",
    ...episode.key,
    device: deviceId(),
    position: episode.progress ?? 0,
    at: episode.progressAt,
    seen: episode.progressSeen ?? 0,
  });
}

export async function dismissEpisode(id: number) {
  recordState(id, "dismissed", Date.now());
  await db.update(episodes).set({ dismissed: true }).where(eq(episodes.id, id));
}

/** Puts an episode back in Your Queue, whether it was dismissed, finished or never there. */
export async function addToQueue(id: number) {
  recordState(id, "queued", Date.now());
  // A finished one starts over, instead of at its last second
  db.update(episodes).set({ progress: 0, progressAt: Date.now() }).where(and(eq(episodes.id, id), eq(episodes.listened, true))).run();
  await db.update(episodes).set({ dismissed: false, listened: false }).where(eq(episodes.id, id));
  sharePosition(id);
}

/** Where to pick an episode up again. One that was finished starts over. */
export function getResumePosition(id: number): number {
  const row = db
    .select({ progress: episodes.progress, listened: episodes.listened })
    .from(episodes)
    .where(eq(episodes.id, id))
    .all()[0];
  return row && !row.listened ? (row.progress ?? 0) : 0;
}
