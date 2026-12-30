import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import migrations from "../drizzle/migrations";
import { db, expoDb } from "@/db/db";
import { addPodcast, refreshPodcast, refreshPodcasts, removePodcast, setPlaceInShow } from "@/api/podcasts";
import { notifyNewEpisodes } from "@/services/notifications/episodeNotifications";

jest.mock("@/db/db", () => {
  const { drizzle } = require("drizzle-orm/expo-sqlite");
  const expoDb = require("../test/sqlite").openTestDatabase();
  return { expoDb, db: drizzle(expoDb) };
});
jest.mock("@/services/notifications/episodeNotifications", () => ({
  notifyNewEpisodes: jest.fn(async () => {}),
}));
jest.mock("@/services/downloads/downloads", () => ({ sweepDownloads: jest.fn() }));

const raw = (expoDb as any).raw;
const DAY = 86_400_000;
const feeds: Record<string, string | null> = {};

const ep = (id: string, daysAgo: number | null, title = id) =>
  `<item><guid>${id}</guid><title>${title}</title>${
    daysAgo === null ? "" : `<pubDate>${new Date(Date.now() - daysAgo * DAY).toUTCString()}</pubDate>`
  }<enclosure url="https://a.co/${id}.mp3" type="audio/mpeg"/></item>`;
const feed = (...items: string[]) => `<rss><channel><title>Show</title>${items.join("")}</channel></rss>`;
const queue = () =>
  raw.prepare("select episodeId from episodes where not dismissed and not listened order by id").all().map((r: any) => r.episodeId);

beforeAll(async () => {
  await migrate(db as any, migrations as any);
  jest.spyOn(console, "warn").mockImplementation(() => {});
  global.fetch = jest.fn(async (url: string) => {
    const body = feeds[url];
    return { ok: body != null, status: body != null ? 200 : 404, text: async () => body };
  }) as any;
});
beforeEach(() => {
  raw.exec("delete from bookmarks; delete from episodes; delete from podcasts");
  (notifyNewEpisodes as jest.Mock).mockClear();
});

const subscribe = (feedUrl: string) => addPodcast({ feedUrl, collectionName: feedUrl })!;

test("finds new episodes whatever order the feed is in", async () => {
  feeds.a = feed(ep("1", 3), ep("2", 2));
  const show = subscribe("a");
  expect(await refreshPodcast(show)).toBe(2);
  expect(queue()).toEqual(["1", "2"]);
  expect(notifyNewEpisodes).not.toHaveBeenCalled();

  feeds.a = feed(ep("1", 3), ep("2", 2), ep("3", 1));
  expect(await refreshPodcast(show)).toBe(1);
  expect(await refreshPodcast(show)).toBe(0);
  expect(queue()).toEqual(["1", "2", "3"]);
  expect(notifyNewEpisodes).toHaveBeenCalledTimes(1);
});

test("keeps back catalogue that turns up late out of the queue", async () => {
  feeds.a = feed(ep("new", 1));
  const show = subscribe("a");
  await refreshPodcast(show);
  feeds.a = feed(ep("new", 1), ep("ancient", 400), ep("undated", null));
  expect(await refreshPodcast(show)).toBe(0);
  expect(queue()).toEqual(["new"]);
});

test("a date in the future doesn't hide later episodes", async () => {
  feeds.a = feed(ep("typo", -3000));
  const show = subscribe("a");
  await refreshPodcast(show);
  feeds.a = feed(ep("typo", -3000), ep("next", 0));
  expect(await refreshPodcast(show)).toBe(1);
});

test("a refresh corrects an episode without touching the listener's place", async () => {
  feeds.a = feed(ep("1", 1, "Tpyo"));
  const show = subscribe("a");
  await refreshPodcast(show);
  raw.exec("update episodes set progress = 90");
  feeds.a = feed(ep("1", 1, "Typo"));
  await refreshPodcast(show);
  expect({ ...raw.prepare("select title, progress from episodes").get() }).toEqual({ title: "Typo", progress: 90 });
});

test("one broken feed doesn't stop the rest", async () => {
  feeds.gone = null;
  feeds.html = "<html>Sign in</html>";
  feeds.ok = feed(ep("1", 1));
  const failed = await refreshPodcasts(["gone", "html", "ok"].map(subscribe));
  expect(failed.map((p) => p.feedUrl)).toEqual(["gone", "html"]);
  expect(queue()).toEqual(["1"]);
});

test("two shows can use the same episode id", async () => {
  feeds.a = feeds.b = feed(ep("ep-5", 1));
  await refreshPodcasts([subscribe("a"), subscribe("b")]);
  expect(queue()).toEqual(["ep-5", "ep-5"]);
});

test("subscribing twice changes nothing", () => {
  subscribe("a");
  expect(addPodcast({ feedUrl: "a" })).toBeNull();
});

test("unsubscribing takes only that show's episodes and bookmarks", async () => {
  feeds.a = feeds.b = feed(ep("1", 1));
  const [a, b] = [subscribe("a"), subscribe("b")];
  await refreshPodcasts([a, b]);
  raw.exec("insert into bookmarks (episodeId, episodeDbId, position, createdAt) select episodeId, id, 5, 0 from episodes");
  removePodcast(a.id);
  expect(raw.prepare("select podcastId from episodes").all().map((r: any) => r.podcastId)).toEqual([b.id]);
  expect(raw.prepare("select count(*) n from bookmarks").get().n).toBe(1);
});

test("a feed that finishes loading after unsubscribing leaves nothing behind", async () => {
  feeds.a = feed(ep("1", 1));
  const show = subscribe("a");
  const loading = refreshPodcast(show);
  removePodcast(show.id);
  expect(await loading).toBe(0);
  expect(queue()).toEqual([]);
});

test("a feed with thousands of episodes is saved whole", async () => {
  feeds.a = feed(...Array.from({ length: 3000 }, (_, i) => ep(`e${i}`, i)));
  expect(await refreshPodcast(subscribe("a"))).toBe(3000);
  expect(queue()).toHaveLength(3000);
  expect(raw.prepare("select count(*) n from episodes").get().n).toBe(3000);
});

test("a show without artwork still has a name in the queue", async () => {
  feeds.a = feed(ep("1", 1));
  await refreshPodcast(subscribe("a"));
  const { queueQuery } = require("@/db/hooks/episodes");
  expect((await queueQuery(5))[0].podcasts).toMatchObject({ collectionName: "a", artworkUrl600: null });
});

test("a show's page searches and filters every episode, not just the ones on screen", async () => {
  feeds.a = feed(ep("1", 1, "New"), ep("2", 2, "Newish"), ep("3", 300, "Bird boxes"));
  const show = subscribe("a");
  await refreshPodcast(show);
  raw.exec("update episodes set listened = 1 where episodeId = '1'");
  const { episodesQuery } = require("@/db/hooks/episodes");
  const titles = async (...args: any[]) => (await episodesQuery(show.id, ...args)).map((e: any) => e.title);
  expect(await titles(1, true, "")).toEqual(["Newish"]);
  expect(await titles(1, true, "bird")).toEqual(["Bird boxes"]);
  expect(await titles(5, false, "")).toEqual(["New", "Newish", "Bird boxes"]);
});

test("the queue goes by date, either way round", async () => {
  feeds.a = feed(ep("mid", 5), ep("new", 1), ep("old", 90));
  await refreshPodcast(subscribe("a"));
  const { queueQuery } = require("@/db/hooks/episodes");
  const order = async (o: string) => (await queueQuery(5, o)).map((r: any) => r.episodes.title);
  expect(await order("newest")).toEqual(["new", "mid", "old"]);
  expect(await order("oldest")).toEqual(["old", "mid", "new"]);
});

test("saying where you were hears everything up to there, and picking again corrects it", async () => {
  feeds.a = feeds.b = feed(ep("4", 1), ep("3", 2), ep("2", 3), ep("1", 4), ep("undated", null));
  const [show, other] = [subscribe("a"), subscribe("b")];
  await refreshPodcasts([show, other]);
  raw.exec(`update episodes set listened = 1, listenedAt = 5 where episodeId = '4' and podcastId = ${show.id}`);
  const heard = () => raw.prepare("select episodeId, listenedAt from episodes where listened order by episodeId").all().map((r: any) => [r.episodeId, r.listenedAt]);
  const mine = () => raw.prepare(`select episodeId from episodes where not dismissed and not listened and podcastId = ${show.id} order by episodeId`).all().map((r: any) => r.episodeId);
  const at = (id: string) => raw.prepare("select created from episodes where episodeId = ?").get(id);

  setPlaceInShow(show.id, at("3"));
  expect(heard()).toEqual([["1", null], ["2", null], ["3", null], ["4", 5], ["undated", null]]);
  expect(mine()).toEqual([]);
  setPlaceInShow(show.id, at("1"));
  expect(heard()).toEqual([["1", null], ["4", 5], ["undated", null]]);
  expect(mine()).toEqual(["2", "3"]);
  setPlaceInShow(show.id, null);
  expect(heard()).toEqual([["4", 5]]);
  expect(mine()).toEqual(["1", "2", "3", "undated"]);
});
