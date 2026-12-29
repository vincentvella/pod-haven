// Brings this device's library in line with the account, and the first time, the account with the library.
import TrackPlayer, { State } from "react-native-track-player";
import { and, eq, gt, gte, isNotNull, lte, max, or } from "drizzle-orm";
import type { SyncDb } from "tidesync";
import { episodesAdded, follow, forgetPodcast, refreshPodcasts, type Podcast } from "@/api/podcasts";
import { db } from "@/db/db";
import { bookmarks, episodes, podcasts } from "@/db/schema";
import { getPodcastSpeeds, savePodcastSpeeds } from "@/hooks/usePodcastSpeeds";
import { DEFAULTS, getSettings, saveSettings, type AppSettings } from "@/hooks/useSettings";
import { deviceId, mergedUser, opened, record, setMergedUser, stateItems } from "./account";
import * as synced from "./definition";
import type { Item } from "./definition";
import { feedKey, isNew, resumeFrom } from "./rules";

const everything = (cloud: SyncDb) => ({
  shows: cloud.select().from(synced.shows).all(),
  episodes: cloud.select().from(synced.episodes).all(),
  positions: cloud.select().from(synced.positions).all(),
  bookmarks: cloud.select().from(synced.bookmarks).all(),
  settings: cloud.select().from(synced.settings).all(),
});
type Cloud = ReturnType<typeof everything>;
type Speeds = Record<string, number>;

const inLibrary = () => db.select().from(podcasts).where(isNotNull(podcasts.feedUrl)).all();
const key = (a: string | number, b: string) => `${a} ${b}`;

/** What the account doesn't know yet about a show in this library. */
function upload(podcast: Podcast, cloud: Cloud, speeds: Speeds): Item[] {
  const now = Date.now();
  const feed = feedKey(podcast.feedUrl!);
  const show = cloud.shows.find((s) => s.feed === feed && !s.removed);
  const states = new Map(cloud.episodes.filter((e) => e.feed === feed).map((e) => [e.episode, e.state]));
  const speed = speeds[podcast.feedUrl!] ?? null;
  const loaded = db.select({ id: episodes.id }).from(episodes).where(eq(episodes.podcastId, podcast.id)).limit(1).get();
  const newest = db
    .select({ at: max(episodes.created) })
    .from(episodes)
    .where(and(eq(episodes.podcastId, podcast.id), lte(episodes.created, now)))
    .get()?.at;
  const from = show?.from ?? (loaded ? (newest ?? now) : null);

  const items: Item[] = [];
  if (!show) items.push({ ...follow(podcast), speed, from });
  else {
    if (show.from === null && from !== null) items.push({ type: "start", feed, from });
    if (!show.folder && podcast.folder) items.push({ type: "folder", feed, folder: podcast.folder });
    if (!show.speed && speed) items.push({ type: "speed", feed, speed });
  }

  const touched = db
    .select()
    .from(episodes)
    .where(
      and(
        eq(episodes.podcastId, podcast.id),
        isNotNull(episodes.episodeId),
        or(eq(episodes.listened, true), eq(episodes.dismissed, false), gt(episodes.progress, 0), gte(episodes.created, from ?? now)),
      ),
    )
    .all();
  const heard: Parameters<typeof stateItems>[2] = [];
  const assumed: typeof heard = [];
  for (const e of touched) {
    const episode = e.episodeId!;
    if (e.listened) {
      if (states.get(episode) !== "listened") heard.push({ episode, state: "listened", at: e.listenedAt ?? 0 });
      continue;
    }
    const queued = !e.dismissed;
    // Both queues are kept. Out of the queue here may only mean this device subscribed later.
    if (queued !== isNew(e.created, from) && (queued || !show)) {
      assumed.push({ episode, state: queued ? "queued" : "dismissed", at: now });
    }
    if (e.progress) {
      // Saved before places had a time: the furthest one wins
      if (!e.progressAt) db.update(episodes).set({ progressAt: now }).where(eq(episodes.id, e.id)).run();
      items.push({ type: "position", feed, episode, device: deviceId(), position: e.progress, at: e.progressAt ?? now, seen: e.progressSeen ?? 0 });
    }
  }
  items.push(...stateItems("state", feed, heard), ...stateItems("assume", feed, assumed));
  return items;
}

/** The episode in the player. iOS can suspend it, so it must not hold the library up. */
async function inPlayer(): Promise<{ id: number; playing: boolean } | null> {
  try {
    const track = await TrackPlayer.getActiveTrack();
    if (!track) return null;
    const { state } = await TrackPlayer.getPlaybackState();
    return { id: Number(track.id), playing: state === State.Playing || state === State.Buffering };
  } catch {
    return null;
  }
}

/** Writes what other devices did into the library. Returns shows to load, a place to move the player to, and what the account lacks. */
function download(cloud: Cloud, speeds: Speeds, player: { id: number; playing: boolean } | null) {
  const news: Item[] = [];
  const added: Podcast[] = [];
  let seekTo: number | null = null;
  const nextSpeeds = { ...speeds };

  const library = inLibrary();
  for (const show of cloud.shows) {
    const here = library.filter((p) => feedKey(p.feedUrl!) === show.feed);
    if (show.removed) here.forEach((p) => forgetPodcast(p.id));
    else if (!here.length) {
      const { url: feedUrl, title: collectionName, artist: artistName, artwork: artworkUrl600, folder } = show;
      added.push(...db.insert(podcasts).values({ feedUrl, collectionName, artistName, artworkUrl600, folder }).onConflictDoNothing().returning().all());
    }
  }
  const byFeed = new Map(inLibrary().map((p) => [feedKey(p.feedUrl!), p]));
  const showById = new Map(cloud.shows.flatMap((s) => (byFeed.has(s.feed) ? [[byFeed.get(s.feed)!.id, s] as const] : [])));

  db.transaction((tx) => {
    for (const [id, show] of showById) {
      const podcast = byFeed.get(show.feed)!;
      if (podcast.folder !== show.folder) tx.update(podcasts).set({ folder: show.folder }).where(eq(podcasts.id, id)).run();
      if (show.speed) nextSpeeds[podcast.feedUrl!] = show.speed;
      else delete nextSpeeds[podcast.feedUrl!];
    }

    const here = new Map(
      tx
        .select({ id: episodes.id, podcastId: episodes.podcastId, episodeId: episodes.episodeId, created: episodes.created, listened: episodes.listened, listenedAt: episodes.listenedAt })
        .from(episodes)
        .where(or(eq(episodes.listened, true), eq(episodes.dismissed, false)))
        .all()
        .map((e) => [key(e.podcastId!, e.episodeId ?? ""), e]),
    );
    const said = new Set<string>();
    for (const e of cloud.episodes) {
      const podcast = byFeed.get(e.feed);
      if (!podcast) continue;
      said.add(key(podcast.id, e.episode));
      const row = here.get(key(podcast.id, e.episode));
      const set =
        e.state === "listened"
          ? (!row?.listened || (row.listenedAt ?? 0) !== e.at) && { listened: true, listenedAt: e.at || null }
          : e.state === "queued"
            ? (!row || row.listened) && { listened: false, dismissed: false }
            : row && { listened: false, dismissed: true };
      if (set) tx.update(episodes).set(set).where(and(eq(episodes.podcastId, podcast.id), eq(episodes.episodeId, e.episode))).run();
    }
    // Everything nobody said anything about follows from when the show was added
    for (const row of here.values()) {
      const show = showById.get(row.podcastId!);
      if (!show || show.from === null || row.listened || said.has(key(row.podcastId!, row.episodeId ?? ""))) continue;
      if (!isNew(row.created, show.from)) tx.update(episodes).set({ dismissed: true }).where(eq(episodes.id, row.id)).run();
    }
    for (const [id, show] of showById) {
      if (show.from === null) continue;
      const missing = tx
        .select({ id: episodes.id, episodeId: episodes.episodeId })
        .from(episodes)
        .where(and(eq(episodes.podcastId, id), eq(episodes.dismissed, true), eq(episodes.listened, false), gte(episodes.created, show.from)))
        .all();
      for (const e of missing) {
        if (!said.has(key(id, e.episodeId ?? ""))) tx.update(episodes).set({ dismissed: false }).where(eq(episodes.id, e.id)).run();
      }
    }

    const elsewhere = new Map<string, Cloud["positions"]>();
    for (const p of cloud.positions) {
      const podcast = p.device !== deviceId() && byFeed.get(p.feed);
      if (!podcast) continue;
      const k = key(podcast.id, p.episode);
      elsewhere.set(k, [...(elsewhere.get(k) ?? []), p]);
    }
    // shortcut: looks up every place other devices ever saved; keep only recent ones if a long history makes this slow
    for (const places of elsewhere.values()) {
      const e = tx
        .select({ id: episodes.id, progress: episodes.progress, progressAt: episodes.progressAt, progressSeen: episodes.progressSeen })
        .from(episodes)
        .where(and(eq(episodes.podcastId, byFeed.get(places[0].feed)!.id), eq(episodes.episodeId, places[0].episode)))
        .get();
      const progressSeen = Math.max(...places.map((p) => p.at));
      if (!e || (e.progressSeen ?? 0) >= progressSeen) continue;
      const mine = { position: e.progress ?? 0, at: e.progressAt ?? 0, seen: e.progressSeen ?? 0 };
      const best = resumeFrom([mine, ...places]);
      const loaded = player?.id === e.id;
      // Never move someone who is listening right now
      const moves = best !== mine && !(loaded && player.playing);
      if (moves && loaded) seekTo = best.position;
      tx.update(episodes)
        .set({ progressSeen, ...(moves && { progress: best.position, progressAt: best.at }) })
        .where(eq(episodes.id, e.id))
        .run();
    }

    const saved = tx
      .select({ bookmark: bookmarks, episodeId: episodes.episodeId, podcastId: episodes.podcastId })
      .from(bookmarks)
      .innerJoin(episodes, eq(bookmarks.episodeDbId, episodes.id))
      .all();
    const known = new Map(cloud.bookmarks.map((b) => [b.id, b]));
    const mine = new Set<string>();
    for (const { bookmark: b, episodeId, podcastId } of saved) {
      // From before sync. Worked out from the bookmark, so a restored backup doesn't make a second one.
      const syncId = b.syncId ?? `${b.id}-${b.createdAt}-${b.position}`;
      if (!b.syncId) tx.update(bookmarks).set({ syncId }).where(eq(bookmarks.id, b.id)).run();
      mine.add(syncId);
      const show = showById.get(podcastId!);
      if (known.get(syncId)?.removed) tx.delete(bookmarks).where(eq(bookmarks.id, b.id)).run();
      else if (!known.has(syncId) && show && episodeId) {
        news.push({ type: "bookmark", bookmark: syncId, feed: show.feed, episode: episodeId, position: b.position, label: b.label, createdAt: b.createdAt });
      }
    }
    for (const b of cloud.bookmarks) {
      const podcast = byFeed.get(b.feed);
      if (b.removed || mine.has(b.id) || !podcast) continue;
      const e = tx.select({ id: episodes.id }).from(episodes).where(and(eq(episodes.podcastId, podcast.id), eq(episodes.episodeId, b.episode))).get();
      if (e) {
        tx.insert(bookmarks)
          .values({ syncId: b.id, episodeId: b.episode, episodeDbId: e.id, position: b.position, label: b.label, createdAt: b.createdAt })
          .run();
      }
    }
  });
  return { news, added, seekTo: seekTo as number | null, speeds: nextSpeeds };
}

async function pass() {
  const account = await opened;
  if (!account) return;
  const [settings, speeds, player] = [await getSettings(), await getPodcastSpeeds(), await inPlayer()];
  // Before it has caught up, "not there" could just mean "not heard yet"
  const { status, user } = account.state();
  if (status !== "live" || !user) return;

  let cloud = account.read(everything);
  const first = mergedUser() !== user;
  const items = inLibrary()
    .filter((p) => first || !cloud.shows.some((s) => s.feed === feedKey(p.feedUrl!)))
    .flatMap((p) => upload(p, cloud, speeds));
  if (first) {
    for (const [name, value] of Object.entries(settings)) {
      const changed = value !== DEFAULTS[name as keyof AppSettings];
      if (changed && !cloud.settings.some((s) => s.name === name)) items.push({ type: "setting", name, value });
    }
  }
  if (items.length) {
    record(...items);
    cloud = account.read(everything);
  }
  if (first) setMergedUser(user);

  const result = download(cloud, speeds, player);
  if (result.news.length) record(...result.news);
  if (JSON.stringify(result.speeds) !== JSON.stringify(speeds)) await savePodcastSpeeds(result.speeds);
  const theirs = cloud.settings.filter(({ name, value }) => {
    const mine = settings[name as keyof AppSettings];
    return typeof mine === typeof value && mine !== value;
  });
  if (theirs.length) await saveSettings({ ...settings, ...Object.fromEntries(theirs.map((s) => [s.name, s.value])) });
  if (result.seekTo !== null) await TrackPlayer.seekTo(result.seekTo);
  if (result.added.length) refreshPodcasts(result.added).catch(() => {});
}

let running = false;
let again = false;

/** One at a time; asked for during a pass, it runs once more after. */
export async function syncLibrary() {
  again = true;
  if (running) return;
  running = true;
  try {
    while (again) {
      again = false;
      await pass();
    }
  } catch (e) {
    console.warn("[sync]", e);
  } finally {
    running = false;
  }
}

let timer: ReturnType<typeof setTimeout> | undefined;
const soon = () => {
  clearTimeout(timer);
  timer = setTimeout(syncLibrary, 300);
};

/** Call once, when the library is ready to be written to. */
export async function startSync() {
  const account = await opened;
  if (!account) return;
  account.subscribe(soon);
  episodesAdded.add(soon);
  soon();
}
