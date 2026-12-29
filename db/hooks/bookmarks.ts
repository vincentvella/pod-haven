import { db } from "../db";
import { bookmarks, episodes, podcasts } from "../schema";
import { eq, desc } from "drizzle-orm";
import { useLiveQuery } from "drizzle-orm/expo-sqlite";
import { randomUUID } from "expo-crypto";
import { record } from "@/sync/account";
import { feedKey } from "@/sync/rules";

export function useBookmarks(episodeDbId: number) {
  return useLiveQuery(
    db
      .select()
      .from(bookmarks)
      .where(eq(bookmarks.episodeDbId, episodeDbId))
      .orderBy(desc(bookmarks.position)),
    [episodeDbId],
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
          // Must come first: Drizzle reads a joined row as missing when its first column is null
          id: podcasts.id,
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
    [limit],
  );
}

export async function addBookmark(episodeDbId: number, position: number, label?: string) {
  const episode = db
    .select({ episodeId: episodes.episodeId, feedUrl: podcasts.feedUrl })
    .from(episodes)
    .innerJoin(podcasts, eq(episodes.podcastId, podcasts.id))
    .where(eq(episodes.id, episodeDbId))
    .get();
  const saved = { position, label: label ?? null, createdAt: Date.now() };
  const syncId = randomUUID();
  if (episode?.feedUrl && episode.episodeId) {
    record({ type: "bookmark", bookmark: syncId, feed: feedKey(episode.feedUrl), episode: episode.episodeId, ...saved });
  }
  db.insert(bookmarks).values({ episodeId: episode?.episodeId ?? "", episodeDbId, syncId, ...saved }).run();
}

export async function deleteBookmark(id: number) {
  const [deleted] = db.delete(bookmarks).where(eq(bookmarks.id, id)).returning().all();
  if (deleted?.syncId) record({ type: "unbookmark", bookmark: deleted.syncId });
}
