import { db } from "@/db/db";
import { episodes } from "@/db/schema";
import { eq } from "drizzle-orm";

// All of these take the episode's row id. The feed's own id is not unique across podcasts.

export async function markEpisodeAsListened(id: number) {
  await db
    .update(episodes)
    .set({ listened: true, listenedAt: Date.now() })
    .where(eq(episodes.id, id));
}

export async function saveEpisodeProgress(id: number, progress: number) {
  await db.update(episodes).set({ progress: Math.floor(progress) }).where(eq(episodes.id, id));
}

export async function dismissEpisode(id: number) {
  await db.update(episodes).set({ dismissed: true }).where(eq(episodes.id, id));
}

/** Puts an episode back in Your Queue, whether it was dismissed, finished or never there. */
export async function addToQueue(id: number) {
  await db.update(episodes).set({ dismissed: false, listened: false }).where(eq(episodes.id, id));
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
