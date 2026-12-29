import { db } from "@/db/db";
import { podcasts } from "@/db/schema";
import { eq } from "drizzle-orm";
import { record } from "@/sync/account";
import { feedKey } from "@/sync/rules";

export async function setPodcastFolder(podcastId: number, folder: string | null) {
  const podcast = db.select({ feedUrl: podcasts.feedUrl }).from(podcasts).where(eq(podcasts.id, podcastId)).get();
  if (podcast?.feedUrl) record({ type: "folder", feed: feedKey(podcast.feedUrl), folder });
  await db.update(podcasts).set({ folder }).where(eq(podcasts.id, podcastId));
}
