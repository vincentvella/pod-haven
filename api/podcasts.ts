import { db } from "@/db/db";
import {
  bookmarks,
  podcasts as podcastsTable,
  episodes as episodesTable,
} from "@/db/schema";
import { and, eq, inArray, isNotNull, isNull, lt, not, or, sql } from "drizzle-orm";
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
import { opened, record, stateItems, syncedShow } from "@/sync/account";
import { feedKey, isNew, queueStart } from "@/sync/rules";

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

/** Called whenever a feed brought in episodes. */
export const episodesAdded = new Set<() => void>();

/** Fetches one feed and saves what changed. Returns how many episodes are new to the listener. */
export async function refreshPodcast(podcast: Podcast): Promise<number> {
  if (!podcast.feedUrl) return 0;
  const xml = await fetchFeed(podcast.feedUrl);
  await opened;
  const synced = syncedShow(podcast.feedUrl);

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

  // A new subscription puts every episode in the queue; "Where were you?" on its page takes out the heard ones
  if (saved.length === 0 && added.length > 0) {
    if (synced?.from != null) {
      // Another device subscribed first, and knows what was new then
      for (const episode of added) episode.dismissed = !isNew(episode.created ?? null, synced.from);
    } else if (synced) {
      synced.from = queueStart(added);
      record({ type: "start", feed: synced.feed, from: synced.from });
    }
  }

  if (synced) {
    const { feed, from, states } = synced;
    const unexpected = added.filter((e) => !states.has(e.episodeId!) && e.dismissed === isNew(e.created ?? null, from));
    record(
      ...stateItems("assume", feed, unexpected.map((e) => ({ episode: e.episodeId!, state: e.dismissed ? "dismissed" : "queued", at: now }))),
    );
    for (const episode of added) {
      const state = states.get(episode.episodeId!);
      if (state) episode.dismissed = state !== "queued";
    }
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
  // Places and bookmarks from other devices may have been waiting for these
  if (added.length) episodesAdded.forEach((fn) => fn());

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
  const added = db.insert(podcastsTable).values(values).onConflictDoNothing().returning().all()[0] ?? null;
  if (added?.feedUrl) record(follow(added));
  return added;
}

export const follow = (podcast: Podcast) => ({
  type: "follow" as const,
  feed: feedKey(podcast.feedUrl!),
  url: podcast.feedUrl!,
  title: podcast.collectionName,
  artist: podcast.artistName,
  artwork: podcast.artworkUrl600,
  folder: podcast.folder,
  speed: null as number | null,
  from: null as number | null,
});

export function removePodcast(podcastId: number) {
  const podcast = db.select().from(podcastsTable).where(eq(podcastsTable.id, podcastId)).get();
  if (podcast?.feedUrl) record({ type: "unfollow", feed: feedKey(podcast.feedUrl) });
  forgetPodcast(podcastId);
}

/** Removes it from this device only. */
export function forgetPodcast(podcastId: number) {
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

/** From this device only. Sign out first, or the account puts it all back. */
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
  const older = and(
    lt(episodesTable.created, olderThan),
    eq(episodesTable.podcastId, podcastId),
    eq(episodesTable.dismissed, false),
  );
  const podcast = db.select().from(podcastsTable).where(eq(podcastsTable.id, podcastId)).get();
  const queued = db.select().from(episodesTable).where(and(older, eq(episodesTable.listened, false), isNotNull(episodesTable.episodeId))).all();
  if (podcast?.feedUrl) {
    const at = Date.now();
    record(...stateItems("state", feedKey(podcast.feedUrl), queued.map((e) => ({ episode: e.episodeId!, state: "dismissed", at }))));
  }
  await db.update(episodesTable).set({ dismissed: true }).where(older);
}

/**
 * Says where the listener is in a show: the given episode and everything older counts as listened,
 * and the rest goes in the queue. Null when they haven't started. Doing it again corrects it:
 * only episodes finished in the app, which have a time, stay listened whatever is picked.
 */
export function setPlaceInShow(podcastId: number, last: { created: number | null } | null) {
  const ofShow = and(eq(episodesTable.podcastId, podcastId), or(eq(episodesTable.listened, false), isNull(episodesTable.listenedAt)));
  // Undated episodes are listed last, so they count as the oldest
  const heard = last ? sql`coalesce(${episodesTable.created}, 0) <= ${last.created ?? 0}` : sql`false`;
  const podcast = db.select().from(podcastsTable).where(eq(podcastsTable.id, podcastId)).get();
  const columns = { episode: episodesTable.episodeId };
  const known = isNotNull(episodesTable.episodeId);
  const toHeard = db.select(columns).from(episodesTable).where(and(ofShow, heard, known, eq(episodesTable.listened, false))).all();
  const toQueue = db
    .select(columns)
    .from(episodesTable)
    .where(and(ofShow, not(heard), known, or(eq(episodesTable.listened, true), eq(episodesTable.dismissed, true))))
    .all();
  db.transaction((tx) => {
    // No time, because nobody knows when: that keeps them out of the history and the listening stats
    tx.update(episodesTable).set({ listened: true, listenedAt: null }).where(and(ofShow, heard)).run();
    tx.update(episodesTable).set({ listened: false, dismissed: false }).where(and(ofShow, not(heard))).run();
  });
  if (!podcast?.feedUrl) return;
  const feed = feedKey(podcast.feedUrl);
  const at = Date.now();
  record(
    ...stateItems("state", feed, toHeard.map((e) => ({ episode: e.episode!, state: "listened", at: 0 }))),
    ...stateItems("state", feed, toQueue.map((e) => ({ episode: e.episode!, state: "queued", at }))),
  );
}
