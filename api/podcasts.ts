import { db } from "@/db/db";
import {
  podcasts as podcastsTable,
  episodes as episodesTable,
} from "@/db/schema";
import { and, desc, eq, lt } from "drizzle-orm";
import { parseFeedItems, RssItem } from "@/services/rss/parseRss";
import { notifyNewEpisodes } from "@/services/notifications/episodeNotifications";

type Podcast = typeof podcastsTable.$inferSelect;
type Episode = typeof episodesTable.$inferSelect;

type OnCheckingPodcasts = (
  podcast: Podcast,
  position: number,
  total: number,
) => void;
type OnFoundEpisodes = (count: number) => void;
type OnSavingEpisodes = (count: number) => void;

// Stay within SQLite's default variable limit (999 / 13 columns ≈ 76 rows per statement)
const SQL_CHUNK_SIZE = 75;

function toEpisodeRow(item: RssItem, podcastId: number): Omit<Episode, "id"> {
  return {
    episodeId: item.id,
    title: item.title,
    description: item.description,
    link: item.link,
    published: item.published,
    created: item.created,
    category: item.category,
    content: null,
    enclosures: item.enclosures,
    content_encoded: item.content_encoded,
    itunes_duration: item.itunes_duration,
    itunes_episode_type: item.itunes_episode_type,
    media: null,
    podcastId,
    listened: false,
    dismissed: false,
    progress: 0,
    listenedAt: null,
    chaptersUrl: item.chaptersUrl,
    transcriptUrl: item.transcriptUrl,
  };
}

// Single transaction so useLiveQuery fires once instead of once per chunk
async function insertAll(rows: Omit<Episode, "id">[]) {
  if (!rows.length) return;
  await db.transaction(async (tx) => {
    for (let i = 0; i < rows.length; i += SQL_CHUNK_SIZE) {
      await tx
        .insert(episodesTable)
        .values(rows.slice(i, i + SQL_CHUNK_SIZE))
        .onConflictDoNothing();
    }
  });
}

export async function fetchNewPodcasts(
  savedPodcasts: Podcast[],
  onCheckingPodcasts: OnCheckingPodcasts,
  onFoundEpisodes: OnFoundEpisodes,
  onSavingEpisodes: OnSavingEpisodes,
) {
  for (const [i, podcast] of savedPodcasts.entries()) {
    onCheckingPodcasts(podcast, i, savedPodcasts.length);
    if (!podcast.feedUrl) continue;

    const lastSavedPodcast = await db
      .select()
      .from(episodesTable)
      .where(eq(episodesTable.podcastId, podcast.id))
      .orderBy(desc(episodesTable.created))
      .limit(1);

    const lastSavedEpisode = lastSavedPodcast[0] ?? null;
    const newerThan =
      lastSavedEpisode?.created != null ? lastSavedEpisode.created : undefined;

    const rows: Omit<Episode, "id">[] = [];
    for await (const item of parseFeedItems(podcast.feedUrl, newerThan)) {
      if (!item.created) continue;
      if (lastSavedEpisode && !lastSavedEpisode.created) {
        if (item.created <= Date.now() - 7 * 24 * 60 * 60 * 1000) continue;
      }
      rows.push(toEpisodeRow(item, podcast.id));
    }

    onFoundEpisodes(rows.length);
    if (rows.length > 0) {
      onSavingEpisodes(rows.length);
      await insertAll(rows);
      notifyNewEpisodes(
        podcast.collectionName ?? podcast.trackName ?? "Podcast",
        rows.length,
        podcast.artworkUrl600,
        podcast.feedUrl,
      ).catch(() => {});
    }
  }
}


export async function addPodcast(podcast: Omit<Podcast, "id">): Promise<Podcast> {
  const [inserted] = await db.insert(podcastsTable).values(podcast).returning();
  return inserted;
}

export async function removePodcast(podcastId: number): Promise<void> {
  await db.delete(podcastsTable).where(eq(podcastsTable.id, podcastId));
  await db.delete(episodesTable).where(eq(episodesTable.podcastId, podcastId));
}

export async function removePodcastByFeedUrl(feedUrl: string): Promise<void> {
  await db.delete(podcastsTable).where(eq(podcastsTable.feedUrl, feedUrl));
}

export async function dismissEpisodesOlderThan(
  podcastId: number,
  olderThan: number,
): Promise<void> {
  await db
    .update(episodesTable)
    .set({ dismissed: true })
    .where(and(lt(episodesTable.created, olderThan), eq(episodesTable.podcastId, podcastId)));
}
