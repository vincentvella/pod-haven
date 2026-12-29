import { db } from "@/db/db";
import {
  bookmarks,
  podcasts as podcastsTable,
  episodes as episodesTable,
} from "@/db/schema";
import { and, eq, inArray, lt } from "drizzle-orm";
import {
  fetchFeed,
  parseChannel,
  parseItem,
  parseItemId,
  RssItem,
  splitItems,
} from "@/services/rss/parseRss";
import { notifyNewEpisodes } from "@/services/notifications/episodeNotifications";
import { sweepDownloads } from "@/services/downloads/downloads";

export type Podcast = typeof podcastsTable.$inferSelect;
type NewEpisode = typeof episodesTable.$inferInsert;

// Stay within SQLite's default variable limit (999 / 15 columns ≈ 66 rows per statement)
const SQL_CHUNK_SIZE = 60;
// Hand the thread back this often, so a feed with thousands of episodes doesn't freeze the app
const ITEMS_PER_SLICE = 100;
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function toEpisodeRow(item: RssItem, podcastId: number, dismissed: boolean): NewEpisode {
  return {
    episodeId: item.id,
    title: item.title,
    description: item.description,
    link: item.link,
    published: item.published,
    created: item.created,
    category: item.category,
    enclosures: item.enclosures,
    content_encoded: item.content_encoded,
    itunes_duration: item.itunes_duration,
    itunes_episode_type: item.itunes_episode_type,
    podcastId,
    dismissed,
    chaptersUrl: item.chaptersUrl,
    transcriptUrl: item.transcriptUrl,
  };
}

/** Fetches one feed and saves what changed. Returns how many episodes are new to the listener. */
export async function refreshPodcast(podcast: Podcast): Promise<number> {
  if (!podcast.feedUrl) return 0;
  const xml = await fetchFeed(podcast.feedUrl);

  const saved = db
    .select({
      id: episodesTable.id,
      episodeId: episodesTable.episodeId,
      title: episodesTable.title,
      description: episodesTable.description,
      created: episodesTable.created,
      enclosures: episodesTable.enclosures,
    })
    .from(episodesTable)
    .where(eq(episodesTable.podcastId, podcast.id))
    .all();
  const savedById = new Map(saved.map((e) => [e.episodeId, e]));
  const now = Date.now();
  // A mistyped date in the future must not make every later episode look old
  const newest = saved.reduce((max, e) => (e.created && e.created <= now ? Math.max(max, e.created) : max), 0);
  const hasUndated = saved.some((e) => e.created === null);

  // Back catalogue that turns up late is listed on the podcast's page, but kept out of the queue
  const isBackCatalogue = (created: number | null) =>
    saved.length > 0 && (created === null ? !hasUndated : created < newest - WEEK_MS);

  const added: NewEpisode[] = [];
  const changed: { id: number; item: RssItem }[] = [];
  let count = 0;
  for (const itemXml of splitItems(xml)) {
    if (++count % ITEMS_PER_SLICE === 0) await new Promise((r) => setTimeout(r, 0));
    const known = savedById.get(parseItemId(itemXml));
    const item = parseItem(itemXml);
    if (!item.id) continue;
    if (!known) {
      added.push(toEpisodeRow(item, podcast.id, isBackCatalogue(item.created)));
    } else if (
      item.enclosures &&
      (known.title !== item.title ||
        known.description !== item.description ||
        known.enclosures?.[0]?.url !== item.enclosures[0].url)
    ) {
      changed.push({ id: known.id, item });
    }
  }

  // A new subscription puts only its newest episode in the queue; the rest wait on its page
  if (saved.length === 0 && added.length > 0) {
    const first = added.reduce((a, b) => ((b.created ?? 0) > (a.created ?? 0) ? b : a));
    for (const episode of added) episode.dismissed = episode !== first;
  }

  const channel = podcast.artworkUrl600 ? null : parseChannel(xml);

  // The driver is synchronous: an async callback here would commit before it did any work
  const inserted = db.transaction((tx) => {
    // Unsubscribed while the feed was loading
    if (!tx.select().from(podcastsTable).where(eq(podcastsTable.id, podcast.id)).get()) return false;
    for (let i = 0; i < added.length; i += SQL_CHUNK_SIZE) {
      tx.insert(episodesTable)
        .values(added.slice(i, i + SQL_CHUNK_SIZE))
        .onConflictDoNothing()
        .run();
    }
    for (const { id, item } of changed) {
      tx.update(episodesTable)
        .set({
          title: item.title,
          description: item.description,
          content_encoded: item.content_encoded,
          enclosures: item.enclosures,
          link: item.link,
          chaptersUrl: item.chaptersUrl,
          transcriptUrl: item.transcriptUrl,
        })
        .where(eq(episodesTable.id, id))
        .run();
    }
    if (channel) {
      tx.update(podcastsTable)
        .set({
          collectionName: podcast.collectionName || channel.title,
          artistName: podcast.artistName || channel.author,
          artworkUrl600: channel.artworkUrl,
        })
        .where(eq(podcastsTable.id, podcast.id))
        .run();
    }
    return true;
  });
  if (!inserted) return 0;

  const fresh = added.filter((e) => !e.dismissed).length;
  // Nobody needs telling about the back catalogue of a show they just subscribed to
  if (fresh > 0 && saved.length > 0) {
    notifyNewEpisodes(
      podcast.collectionName ?? podcast.trackName ?? "Podcast",
      fresh,
      podcast.artworkUrl600,
      podcast.feedUrl,
    ).catch(() => {});
  }
  return fresh;
}

/** Refreshes every podcast given. One broken feed never stops the others; returns those that failed. */
export async function refreshPodcasts(podcasts: Podcast[]): Promise<Podcast[]> {
  const failed: Podcast[] = [];
  for (const podcast of podcasts) {
    try {
      await refreshPodcast(podcast);
    } catch (e) {
      console.warn(`[refresh] ${podcast.feedUrl}: ${e}`);
      failed.push(podcast);
    }
  }
  return failed;
}

/** Subscribes to a podcast, or returns null when it is already in the library. */
export function addPodcast(podcast: typeof podcastsTable.$inferInsert): Podcast | null {
  const { id: _, ...values } = podcast;
  return db.insert(podcastsTable).values(values).onConflictDoNothing().returning().all()[0] ?? null;
}

export function removePodcast(podcastId: number) {
  db.transaction((tx) => {
    const ids = tx
      .select({ id: episodesTable.id })
      .from(episodesTable)
      .where(eq(episodesTable.podcastId, podcastId));
    tx.delete(bookmarks).where(inArray(bookmarks.episodeDbId, ids)).run();
    tx.delete(episodesTable).where(eq(episodesTable.podcastId, podcastId)).run();
    tx.delete(podcastsTable).where(eq(podcastsTable.id, podcastId)).run();
  });
  sweepDownloads();
}

export function removeEverything() {
  db.transaction((tx) => {
    tx.delete(bookmarks).run();
    tx.delete(episodesTable).run();
    tx.delete(podcastsTable).run();
  });
  sweepDownloads();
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
