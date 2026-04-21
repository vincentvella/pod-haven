import { db } from "@/db/db";
import { podcasts } from "@/db/schema";
import { eq } from "drizzle-orm";

export async function setPodcastFolder(podcastId: number, folder: string | null) {
  await db.update(podcasts).set({ folder }).where(eq(podcasts.id, podcastId));
}

export async function renameFolder(from: string, to: string | null) {
  await db.update(podcasts).set({ folder: to }).where(eq(podcasts.folder, from));
}
