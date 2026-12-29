// What syncs between one person's devices. Shared by the app and the cloud, which both run `apply`.
// Old builds stay in use and every change is kept: see "Changing it later" in tidesync's README before editing.
import { and, eq, sql } from "drizzle-orm";
import { integer, primaryKey, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { defineSync, type SyncDb } from "tidesync";
import { z } from "zod";

/** `feed` is the show's address without http(s), so every device means the same show by it. */
export const shows = sqliteTable("shows", {
  feed: text().primaryKey(),
  url: text().notNull(),
  title: text(),
  artist: text(),
  artwork: text(),
  folder: text(),
  speed: real(),
  /** Episodes from this moment on belong in the queue unless `episodes` says otherwise. Null until a device has loaded the feed. */
  from: integer(),
  /** Kept as a marker, so a device can tell "unsubscribed elsewhere" from "never heard of it". */
  removed: integer({ mode: "boolean" }).notNull().default(false),
});

/** Only episodes whose state isn't what `shows.from` implies. */
export const episodes = sqliteTable("episodes", {
  feed: text().notNull(),
  episode: text().notNull(),
  state: text({ enum: ["queued", "listened", "dismissed"] }).notNull(),
  at: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.feed, t.episode] })]);

/** One row for each device, so a phone that was offline can't wipe out the tablet's place. */
export const positions = sqliteTable("positions", {
  feed: text().notNull(),
  episode: text().notNull(),
  device: text().notNull(),
  position: integer().notNull(),
  at: integer().notNull(),
  /** The newest `at` of another device that this one knew about when it saved. */
  seen: integer().notNull(),
}, (t) => [primaryKey({ columns: [t.feed, t.episode, t.device] })]);

export const bookmarks = sqliteTable("bookmarks", {
  id: text().primaryKey(),
  feed: text().notNull(),
  episode: text().notNull(),
  position: integer().notNull(),
  label: text(),
  createdAt: integer().notNull(),
  removed: integer({ mode: "boolean" }).notNull().default(false),
});

export const settings = sqliteTable("settings", {
  name: text().primaryKey(),
  value: text({ mode: "json" }).$type<number | string | boolean>().notNull(),
});

const name = z.string().min(1).max(5000);
const optional = z.string().max(5000).nullable();
const time = z.int().min(0);
const speed = z.number().positive().max(10).nullable();
const episode = { feed: name, episode: name };
export const MAX_EPISODES = 200;
const states = z.array(z.object({ episode: name, state: z.enum(["queued", "listened", "dismissed"]), at: time })).min(1).max(MAX_EPISODES);

const item = z.discriminatedUnion("type", [
  z.object({ type: z.literal("follow"), feed: name, url: name, title: optional, artist: optional, artwork: optional, folder: optional, speed, from: time.nullable() }),
  z.object({ type: z.literal("unfollow"), feed: name }),
  z.object({ type: z.literal("start"), feed: name, from: time }),
  z.object({ type: z.literal("folder"), feed: name, folder: optional }),
  z.object({ type: z.literal("speed"), feed: name, speed }),
  z.object({ type: z.literal("state"), feed: name, episodes: states }),
  /** What a device worked out by itself. Never overrides what the person did. */
  z.object({ type: z.literal("assume"), feed: name, episodes: states }),
  z.object({ type: z.literal("position"), ...episode, device: name, position: time, at: time, seen: time }),
  z.object({ type: z.literal("bookmark"), bookmark: name, ...episode, position: time, label: optional, createdAt: time }),
  z.object({ type: z.literal("unbookmark"), bookmark: name }),
  z.object({ type: z.literal("setting"), name, value: z.union([z.number(), z.string().max(100), z.boolean()]) }),
]);
export type Item = z.infer<typeof item>;

export const MAX_ITEMS = 200;
const change = z.object({ id: z.uuid(), items: z.array(item).min(1).max(MAX_ITEMS) });
export type Change = z.infer<typeof change>;

// Cloudflare allows 100 values in one statement
const ROWS = 25;

function applyItem(db: SyncDb, c: Item): void {
  // Another device may have unsubscribed: what was said about the show's episodes went with it
  const followed = (feed: string) => db.select().from(shows).where(and(eq(shows.feed, feed), eq(shows.removed, false))).get();
  switch (c.type) {
    case "follow": {
      if (followed(c.feed)) return;
      const { type: _, ...show } = c;
      return void db.insert(shows).values(show).onConflictDoUpdate({ target: shows.feed, set: { ...show, removed: false } }).run();
    }
    case "unfollow":
      for (const table of [episodes, positions, bookmarks]) db.delete(table).where(eq(table.feed, c.feed)).run();
      return void db.update(shows).set({ removed: true, title: null, artist: null, artwork: null, folder: null, speed: null, from: null }).where(eq(shows.feed, c.feed)).run();
    case "start":
      if (followed(c.feed)?.from === null) db.update(shows).set({ from: c.from }).where(eq(shows.feed, c.feed)).run();
      return;
    case "folder":
      if (followed(c.feed)) db.update(shows).set({ folder: c.folder }).where(eq(shows.feed, c.feed)).run();
      return;
    case "speed":
      if (followed(c.feed)) db.update(shows).set({ speed: c.speed }).where(eq(shows.feed, c.feed)).run();
      return;
    case "state":
    case "assume": {
      if (!followed(c.feed)) return;
      for (let i = 0; i < c.episodes.length; i += ROWS) {
        const insert = db.insert(episodes).values(c.episodes.slice(i, i + ROWS).map((e) => ({ feed: c.feed, ...e })));
        if (c.type === "assume") insert.onConflictDoNothing().run();
        else insert.onConflictDoUpdate({ target: [episodes.feed, episodes.episode], set: { state: sql`excluded.state`, at: sql`excluded.at` } }).run();
      }
      return;
    }
    case "position": {
      if (!followed(c.feed)) return;
      const { type: _, ...row } = c;
      return void db.insert(positions).values(row).onConflictDoUpdate({ target: [positions.feed, positions.episode, positions.device], set: row }).run();
    }
    case "bookmark": {
      if (!followed(c.feed)) return;
      const { type: _, bookmark: id, ...row } = c;
      return void db.insert(bookmarks).values({ id, ...row }).onConflictDoNothing().run();
    }
    case "unbookmark":
      return void db.update(bookmarks).set({ removed: true, label: null }).where(eq(bookmarks.id, c.bookmark)).run();
    case "setting":
      return void db.insert(settings).values({ name: c.name, value: c.value }).onConflictDoUpdate({ target: settings.name, set: { value: c.value } }).run();
    default:
      return c satisfies never;
  }
}

/** Changes that set something outright, so only the last one needs keeping. */
function replaces(c: Item): string | null {
  switch (c.type) {
    case "folder":
    case "speed":
      return JSON.stringify([c.type, c.feed]);
    case "state":
      return c.episodes.length === 1 ? JSON.stringify([c.type, c.feed, c.episodes[0].episode]) : null;
    case "position":
      return JSON.stringify([c.type, c.feed, c.episode, c.device]);
    case "setting":
      return JSON.stringify([c.type, c.name]);
    default:
      return null;
  }
}

export const definition = defineSync<Change>({
  protocol: 1,
  change,
  tables: [shows, episodes, positions, bookmarks, settings],
  apply: (db, { items }) => items.forEach((c) => applyItem(db, c)),
  replaces: ({ items }) => (items.length === 1 ? replaces(items[0]) : null),
});
