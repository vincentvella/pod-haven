import { db } from "../db";
import { bookmarks, episodes } from "../schema";
import { eq, desc } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";

export function useBookmarks(episodeId: string) {
  return useLiveQuery(
    db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.episodeId, episodeId))
      .orderBy(desc(bookmarks.position)),
  );
}

export async function addBookmark(episodeId: string, episodeDbId: number, position: number, label?: string) {
  await db.insert(bookmarks).values({
    episodeId,
    episodeDbId,
    position,
    label: label ?? null,
    createdAt: Date.now(),
  });
}

export async function deleteBookmark(id: number) {
  await db.delete(bookmarks).where(eq(bookmarks.id, id));
}
