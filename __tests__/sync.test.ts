// Several devices, each with its own copy of the app's modules and databases, sharing one pretend cloud.
import { resumeFrom, feedKey } from "@/sync/rules";

const DAY = 86_400_000;
const NOW = Date.now();
const feeds: Record<string, string> = {};
const ep = (id: string, daysAgo: number | null) =>
  `<item><guid>${id}</guid><title>${id}</title>${
    daysAgo === null ? "" : `<pubDate>${new Date(NOW - daysAgo * DAY).toUTCString()}</pubDate>`
  }<enclosure url="https://a.co/${id}.mp3" type="audio/mpeg"/></item>`;
const feed = (...items: string[]) => `<rss><channel><title>Show</title>${items.join("")}</channel></rss>`;

type Log = { seq: number; change: any; key: string | null }[];
let mockLog: Log = [];
let mockSeq = 0;
let mockDevices: any[] = [];
let mockNext: any;

/** tidesync's account, without the network: changes wait here while offline, and the cloud keeps only the last of those that replace each other. */
function mockAccount() {
  const { drizzle } = require("drizzle-orm/expo-sqlite");
  const { definition } = require("@/sync/definition");
  const migrations = require("@/sync/migrations.gen").default;
  const client = require("../test/sqlite").openTestDatabase();
  const cloud = drizzle(client);
  for (const sql of Object.values(migrations.migrations) as string[]) client.raw.exec(sql.replaceAll("--> statement-breakpoint", ""));
  let [seen, user, online] = [0, "vera" as string | null, true];
  let pending: any[] = [];
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((l) => l());
  const catchUp = () => {
    if (!online || !user) return;
    for (const { seq, change } of mockLog) if (seq > seen) definition.apply(cloud, change);
    seen = Math.max(seen, ...mockLog.map((l) => l.seq));
    tell();
  };
  const push = () => {
    if (!online) return;
    for (const change of pending.splice(0)) {
      const key = definition.replaces(change);
      if (key) mockLog = mockLog.filter((l) => l.key !== key);
      mockLog.push({ seq: ++mockSeq, change, key });
    }
    mockDevices.forEach((d) => d.account.catchUp());
  };
  return {
    state: () => ({ signedIn: !!user, user, status: online ? "live" : "offline", waiting: pending.length }),
    subscribe: (l: () => void) => (listeners.add(l), () => listeners.delete(l)),
    change(...changes: any[]) {
      pending.push(...changes.map((c) => definition.change.parse(JSON.parse(JSON.stringify(c)))));
      push();
      tell();
    },
    read(query: any) {
      client.raw.exec("savepoint look");
      try {
        for (const change of pending) definition.apply(cloud, change);
        return query(cloud);
      } finally {
        client.raw.exec("rollback to look; release look");
      }
    },
    catchUp,
    signOut: async () => {
      user = null;
      [seen, pending] = [0, []];
      client.raw.exec("delete from shows; delete from episodes; delete from positions; delete from bookmarks; delete from settings");
    },
    signInWith: async () => { user = "vera"; catchUp(); },
    go(to: "offline" | "online") {
      online = to === "online";
      if (!online) return;
      catchUp();
      push();
    },
  };
}

jest.mock("tidesync/expo", () => ({ openSync: async () => (mockNext.account = mockAccount()) }));
jest.mock("@/db/db", () => {
  const { drizzle } = require("drizzle-orm/expo-sqlite");
  const expoDb = require("../test/sqlite").openTestDatabase();
  return { expoDb, db: drizzle(expoDb) };
});
jest.mock("expo-sqlite/kv-store", () => {
  const kept = new Map();
  return { __esModule: true, default: { getItemSync: (k: string) => kept.get(k) ?? null, setItemSync: (k: string, v: string) => void kept.set(k, v), removeItemSync: (k: string) => kept.delete(k) } };
});
jest.mock("expo-crypto", () => ({ randomUUID: () => require("node:crypto").randomUUID() }));
jest.mock("expo-file-system/legacy", () => {
  const files = new Map();
  return {
    documentDirectory: "/",
    getInfoAsync: async (p: string) => ({ exists: files.has(p) }),
    readAsStringAsync: async (p: string) => files.get(p),
    writeAsStringAsync: async (p: string, v: string) => void files.set(p, v),
  };
});
jest.mock("react-native-track-player", () => {
  const player = { track: undefined as any, state: "paused", seekTo: jest.fn(async () => {}), getActiveTrack: async () => player.track, getPlaybackState: async () => ({ state: player.state }) };
  return { __esModule: true, default: player, State: { Playing: "playing", Buffering: "buffering" } };
});
jest.mock("@/services/notifications/episodeNotifications", () => ({ notifyNewEpisodes: jest.fn(async () => {}) }));
jest.mock("@/services/downloads/downloads", () => ({ sweepDownloads: jest.fn() }));

async function device({ signedIn = true } = {}) {
  const d: any = (mockNext = {});
  jest.isolateModules(() => {
    d.sync = require("@/sync/account");
    d.library = require("@/sync/library");
    d.api = require("@/api/podcasts");
    d.play = require("@/services/audio/progressHandlers");
    d.marks = require("@/db/hooks/bookmarks");
    d.folders = require("@/api/folders");
    d.settings = require("@/hooks/useSettings");
    d.speeds = require("@/hooks/usePodcastSpeeds");
    d.player = require("react-native-track-player").default;
    d.db = require("@/db/db");
    d.migrated = require("drizzle-orm/expo-sqlite/migrator").migrate(d.db.db, require("../drizzle/migrations").default);
  });
  // After loading, because Expo puts its own in place
  global.fetch = jest.fn(async (url: string) => ({ ok: url in feeds, status: 200, text: async () => feeds[url] })) as any;
  await d.migrated;
  await d.sync.opened;
  if (signedIn) d.account.catchUp();
  else await d.account.signOut();
  mockDevices.push(d);
  const all = (sql: string) => d.db.expoDb.raw.prepare(sql).all().map((r: any) => ({ ...r }));
  d.all = all;
  d.queue = () => all("select episodeId from episodes where not dismissed and not listened order by episodeId").map((r: any) => r.episodeId);
  d.listened = () => all("select episodeId from episodes where listened order by episodeId").map((r: any) => r.episodeId);
  d.shows = () => all("select feedUrl from podcasts order by feedUrl").map((r: any) => r.feedUrl);
  d.id = (episode: string) => all(`select id from episodes where episodeId = '${episode}'`)[0].id;
  d.place = (episode: string) => d.play.getResumePosition(d.id(episode));
  d.subscribe = async (feedUrl: string) => {
    const show = d.api.addPodcast({ feedUrl, collectionName: feedUrl });
    await d.api.refreshPodcast(show);
    return show;
  };
  d.refresh = async () => d.api.refreshPodcasts(d.db.db.select().from(require("@/db/schema").podcasts).all());
  d.listenTo = async (episode: string, seconds: number) => {
    await d.play.saveEpisodeProgress(d.id(episode), seconds);
    d.play.sharePosition(d.id(episode));
  };
  return d;
}

/** Until nobody has anything left to do: a pass can load a feed, which asks for another. */
async function settle() {
  for (let i = 0; i < 3; i++) {
    for (const d of mockDevices) await d.library.syncLibrary();
    await new Promise((r) => setTimeout(r, 5));
  }
}

let clock = NOW;
beforeAll(() => {
  process.env.EXPO_PUBLIC_SYNC_CLOUD = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY = "x";
  // Every look at the clock is a minute later, so "newer" is never a tie
  jest.spyOn(Date, "now").mockImplementation(() => (clock += 60_000));
});
beforeEach(() => {
  mockLog = [];
  mockDevices = [];
  clock = NOW;
  for (const k of Object.keys(feeds)) delete feeds[k];
});

test("a show, its folder, speed and queue reach the other device, and later news too", async () => {
  const [phone, tablet] = [await device(), await device()];
  await settle();
  feeds["https://a.co/f"] = feed(ep("1", 9), ep("2", 5));
  const show = await phone.subscribe("https://a.co/f");
  await phone.folders.setPodcastFolder(show.id, "News");
  phone.sync.record({ type: "speed", feed: "a.co/f", speed: 1.5 });
  await settle();
  expect(tablet.all("select feedUrl, folder, collectionName from podcasts")).toEqual([{ feedUrl: "https://a.co/f", folder: "News", collectionName: "https://a.co/f" }]);
  expect(tablet.queue()).toEqual(["1", "2"]);
  expect(await tablet.speeds.getPodcastSpeed("https://a.co/f", 1)).toBe(1.5);

  feeds["https://a.co/f"] = feed(ep("1", 9), ep("2", 5), ep("3", 1));
  await phone.refresh();
  await tablet.play.dismissEpisode(tablet.id("2"));
  await tablet.refresh();
  await settle();
  expect([phone.queue(), tablet.queue()]).toEqual([["1", "3"], ["1", "3"]]);

  tablet.api.removePodcast(tablet.all("select id from podcasts")[0].id);
  await settle();
  expect([phone.shows(), phone.all("select * from episodes")]).toEqual([[], []]);
});

test("two existing libraries become one, without duplicates or losing either queue", async () => {
  const [phone, tablet] = [await device({ signedIn: false }), await device({ signedIn: false })];
  feeds["http://A.co/f/"] = feeds["https://a.co/f"] = feed(ep("1", 90), ep("2", 60), ep("3", 30), ep("4", 5));
  feeds["https://b.co"] = feed(ep("b1", 3));
  await phone.subscribe("https://a.co/f");
  await tablet.subscribe("http://A.co/f/");
  await tablet.subscribe("https://b.co");
  for (const id of ["2", "3"]) await phone.play.dismissEpisode(phone.id(id));
  await phone.play.markEpisodeAsListened(phone.id("4"));
  await phone.play.saveEpisodeProgress(phone.id("1"), 40);
  await phone.marks.addBookmark(phone.id("1"), 7, "here");
  for (const id of ["1", "3"]) await tablet.play.dismissEpisode(tablet.id(id));
  await tablet.play.saveEpisodeProgress(tablet.id("1"), 900);
  tablet.db.expoDb.raw.exec("update episodes set progressAt = null");
  tablet.db.expoDb.raw.exec(`insert into bookmarks (episodeId, episodeDbId, position, createdAt) values ('2', ${tablet.id("2")}, 5, 123)`);
  expect(mockLog).toEqual([]);

  await phone.sync.signInWith("token");
  await settle();
  await tablet.sync.signInWith("token");
  await settle();
  expect(phone.shows()).toEqual(["https://a.co/f", "https://b.co"]);
  expect(tablet.shows()).toEqual(["http://A.co/f/", "https://b.co"]);
  for (const d of [phone, tablet]) {
    expect(d.queue()).toEqual(["1", "2", "b1"]);
    expect(d.listened()).toEqual(["4"]);
    expect(d.place("1")).toBe(900);
    expect(d.all("select episodeId, position, label from bookmarks order by position")).toEqual([{ episodeId: "2", position: 5, label: null }, { episodeId: "1", position: 7, label: "here" }]);
  }
  const before = mockLog.length;
  await settle();
  expect(mockLog.length).toBe(before); // it comes to rest
});

test("an offline phone doesn't undo the tablet's progress, but going back on purpose counts", async () => {
  feeds.a = feed(ep("1", 1));
  const [phone, tablet] = [await device(), await device()];
  await settle();
  await phone.subscribe("a");
  await phone.listenTo("1", 600);
  await settle();
  expect(tablet.place("1")).toBe(600);

  phone.account.go("offline");
  await tablet.listenTo("1", 3000);
  await phone.listenTo("1", 660); // later, but unaware
  await settle();
  expect(phone.place("1")).toBe(660);
  phone.account.go("online");
  await settle();
  expect([phone.place("1"), tablet.place("1")]).toEqual([3000, 3000]);

  await phone.listenTo("1", 120);
  await settle();
  expect([phone.place("1"), tablet.place("1")]).toEqual([120, 120]);
});

test("where you were in a show reaches the other device, even one followed when only the newest was queued", async () => {
  feeds.a = feed(ep("1", 9), ep("2", 5), ep("3", 1));
  const [phone, tablet] = [await device(), await device()];
  await settle();
  // How build 1 left it
  const show = phone.api.addPodcast({ feedUrl: "a", collectionName: "a" });
  phone.sync.record({ type: "start", feed: "a", from: Math.floor((NOW - DAY) / 1000) * 1000 });
  await settle();
  await phone.api.refreshPodcast(show);
  await settle();
  expect([phone.queue(), tablet.queue()]).toEqual([["3"], ["3"]]);

  phone.api.setPlaceInShow(show.id, phone.all("select created from episodes where episodeId = '1'")[0]);
  await settle();
  for (const d of [phone, tablet]) expect([d.queue(), d.listened()]).toEqual([["2", "3"], ["1"]]);
  phone.api.setPlaceInShow(show.id, null);
  await settle();
  for (const d of [phone, tablet]) expect([d.queue(), d.listened()]).toEqual([["1", "2", "3"], []]);
});

test("a paused player moves to the new place, a playing one is left alone", async () => {
  feeds.a = feed(ep("1", 1));
  const [phone, tablet] = [await device(), await device()];
  await settle();
  await phone.subscribe("a");
  await settle();
  phone.player.track = { id: String(phone.id("1")) };
  await tablet.listenTo("1", 500);
  await settle();
  expect(phone.player.seekTo).toHaveBeenCalledWith(500);
  phone.player.state = "playing";
  await tablet.listenTo("1", 800);
  await settle();
  expect(phone.player.seekTo).toHaveBeenCalledTimes(1);
  expect(phone.place("1")).toBe(500);
});

test("what was done offline arrives, and nothing is deleted before the device has caught up", async () => {
  feeds.a = feed(ep("1", 9), ep("2", 1));
  feeds.b = feed(ep("b1", 1));
  const [phone, tablet] = [await device(), await device()];
  await settle();
  await phone.subscribe("a");
  await settle();
  tablet.account.go("offline");
  await tablet.subscribe("b");
  await tablet.play.markEpisodeAsListened(tablet.id("2"));
  await tablet.marks.addBookmark(tablet.id("2"), 30);
  await settle();
  expect(tablet.shows()).toEqual(["a", "b"]);
  expect(phone.queue()).toEqual(["1", "2"]);
  tablet.account.go("online");
  await settle();
  expect([phone.shows(), phone.queue(), phone.listened()]).toEqual([["a", "b"], ["1", "b1"], ["2"]]);
  const at = "select listenedAt from episodes where listened";
  expect(phone.all(at)).toEqual(tablet.all(at));
  await phone.marks.deleteBookmark(phone.all("select id from bookmarks")[0].id);
  await settle();
  expect(tablet.all("select * from bookmarks")).toEqual([]);
});

test("a device that joins later ends up the same from the shortened history", async () => {
  feeds.a = feed(ep("1", 90), ep("2", 20), ep("3", 1), ep("undated", null));
  const phone = await device();
  await settle();
  const show = await phone.subscribe("a");
  await phone.play.addToQueue(phone.id("1"));
  for (let s = 10; s <= 200; s += 10) await phone.listenTo("1", s);
  await phone.play.dismissEpisode(phone.id("1"));
  await phone.play.addToQueue(phone.id("1"));
  await phone.play.addToQueue(phone.id("2"));
  await phone.api.dismissEpisodesOlderThan(show.id, NOW - 10 * DAY);
  await phone.play.addToQueue(phone.id("undated"));
  feeds.a = feed(ep("1", 90), ep("2", 20), ep("3", 1), ep("undated", null), ep("late", 40), ep("4", 0));
  await phone.refresh();
  await settle();
  expect(mockLog.filter((l) => l.change.items[0].type === "position")).toHaveLength(1);
  const late = await device();
  await settle();
  expect(phone.queue()).toEqual(["3", "4", "undated"]);
  expect(late.queue()).toEqual(phone.queue());
  expect(late.all("select progress from episodes where episodeId = '1'")).toEqual([{ progress: 200 }]);
});

test("signing out keeps the library, and unsubscribing afterwards stays on this device", async () => {
  feeds.a = feed(ep("1", 1));
  feeds.b = feed(ep("b1", 1));
  const [phone, tablet] = [await device(), await device()];
  await settle();
  await phone.subscribe("a");
  await phone.subscribe("b");
  await settle();
  await tablet.sync.signOut();
  await settle();
  expect(tablet.shows()).toEqual(["a", "b"]);
  tablet.api.removePodcast(tablet.all("select id from podcasts")[0].id);
  await settle();
  expect(phone.shows()).toEqual(["a", "b"]);
});

test("signing out doesn't wait for the cloud to forget whose library this is", async () => {
  const phone = await device();
  await settle();
  expect(phone.sync.mergedUser()).toBe("vera");
  let answer = () => {};
  phone.account.signOut = () => new Promise<void>((r) => (answer = r));
  const leaving = phone.sync.signOut();
  await Promise.resolve();
  await Promise.resolve();
  expect(phone.sync.mergedUser()).toBeNull();
  answer();
  await leaving;
});

test("settings follow, but a new device's defaults don't replace yours", async () => {
  const phone = await device();
  await phone.settings.saveSettings({ ...phone.settings.DEFAULTS, skipInterval: 30 });
  await settle();
  const tablet = await device();
  await settle();
  expect((await tablet.settings.getSettings()).skipInterval).toBe(30);
  expect((await phone.settings.getSettings()).skipInterval).toBe(30);
});

test("years of listening move over whole", async () => {
  feeds.a = feed(...Array.from({ length: 1500 }, (_, i) => ep(`e${i}`, i)));
  const phone = await device({ signedIn: false });
  await phone.subscribe("a");
  phone.db.expoDb.raw.exec("update episodes set listened = 1, listenedAt = id");
  await phone.sync.signInWith("token");
  const tablet = await device();
  for (let i = 0; i < 50 && tablet.listened().length < 1500; i++) await settle();
  expect(tablet.all("select episodeId, listenedAt from episodes where listened order by episodeId")).toEqual(
    phone.all("select episodeId, listenedAt from episodes order by episodeId"),
  );
  expect(tablet.listened()).toHaveLength(1500);
});

test("which place wins", () => {
  const at = (position: number, time: number, seen = 0) => ({ position, at: time * 60_000, seen: seen * 60_000 });
  expect(resumeFrom([at(10, 5), at(40, 3)]).position).toBe(40); // the latest didn't know of 40
  expect(resumeFrom([at(10, 5, 3), at(40, 3)]).position).toBe(10); // it did, and went back
  expect(resumeFrom([at(40, 5), at(10, 3)]).position).toBe(40);
  expect(feedKey(" HTTP://Feeds.Example.com/Show/ ")).toBe("feeds.example.com/Show");
});
