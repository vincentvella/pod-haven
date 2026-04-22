import { db } from "../db";
import { bookmarks, episodes, podcasts } from "../schema";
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

export function useAllBookmarks(limit = 100) {
  return useLiveQuery(
    db
      .select({
        bookmark: {
          id: bookmarks.id,
          episodeId: bookmarks.episodeId,
          episodeDbId: bookmarks.episodeDbId,
          position: bookmarks.position,
          label: bookmarks.label,
          createdAt: bookmarks.createdAt,
        },
        episode: {
          id: episodes.id,
          title: episodes.title,
          episodeId: episodes.episodeId,
        },
        podcast: {
          collectionName: podcasts.collectionName,
          artworkUrl600: podcasts.artworkUrl600,
          feedUrl: podcasts.feedUrl,
        },
      })
      .from(bookmarks)
      .leftJoin(episodes, eq(bookmarks.episodeDbId, episodes.id))
      .leftJoin(podcasts, eq(episodes.podcastId, podcasts.id))
      .orderBy(desc(bookmarks.createdAt))
      .limit(limit),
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
