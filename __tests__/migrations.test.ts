import { drizzle } from "drizzle-orm/expo-sqlite";
import { migrate } from "drizzle-orm/expo-sqlite/migrator";
import migrations from "../drizzle/migrations";
import { openTestDatabase } from "../test/sqlite";

const upTo = (count: number) => ({
  journal: { ...migrations.journal, entries: migrations.journal.entries.slice(0, count) },
  migrations: migrations.migrations,
});

async function upgrade(before: string) {
  const expoDb = openTestDatabase();
  const db = drizzle(expoDb as any);
  await migrate(db as any, upTo(11) as any);
  expoDb.raw.exec(before);
  await migrate(db as any, migrations as any);
  return (sql: string) => expoDb.raw.prepare(sql).all().map((r: any) => ({ ...r }));
}

test("the April version's library survives the upgrade", async () => {
  const q = await upgrade(`
    insert into podcasts (id, feedUrl, folder) values (1, 'a', null), (2, 'b', 'News'), (3, 'a', 'Mornings');
    insert into episodes (id, podcastId, episodeId, enclosures, progress, listened, dismissed, listenedAt) values
      (1, 1, 'ep-5', '[]', 0, 0, 0, null),
      (2, 2, 'ep-5', '[]', 40, 0, 0, null),
      (3, 3, 'ep-5', '[]', 90, 1, 0, 1000),
      (4, 3, 'only-in-copy', '[]', 7, 0, 0, null),
      (5, 2, null, '[{"url":"https://b.co/5.mp3"}]', 12, 0, 0, null),
      (6, 99, 'gone', '[]', 0, 0, 0, null),
      (7, 99, 'gone-but-heard', '[]', 0, 1, 0, 500);
    insert into bookmarks (id, episodeId, episodeDbId, position, createdAt) values
      (1, 'ep-5', 3, 33, 0), (2, 'ep-5', 2, 22, 0), (3, 'gone-but-heard', 7, 1, 0);`);

  expect(q("select id, feedUrl, folder from podcasts order by id")).toEqual([
    { id: 1, feedUrl: "a", folder: "Mornings" },
    { id: 2, feedUrl: "b", folder: "News" },
  ]);
  expect(q("select id, podcastId, episodeId, progress, listened, listenedAt from episodes order by id")).toEqual([
    { id: 1, podcastId: 1, episodeId: "ep-5", progress: 90, listened: 1, listenedAt: 1000 },
    { id: 2, podcastId: 2, episodeId: "ep-5", progress: 40, listened: 0, listenedAt: null },
    { id: 4, podcastId: 1, episodeId: "only-in-copy", progress: 7, listened: 0, listenedAt: null },
    { id: 5, podcastId: 2, episodeId: "https://b.co/5.mp3", progress: 12, listened: 0, listenedAt: null },
    { id: 7, podcastId: 99, episodeId: "gone-but-heard", progress: 0, listened: 1, listenedAt: 500 },
  ]);
  expect(q("select id, episodeDbId, position from bookmarks order by id")).toEqual([
    { id: 1, episodeDbId: 1, position: 33 },
    { id: 2, episodeDbId: 2, position: 22 },
    { id: 3, episodeDbId: 7, position: 1 },
  ]);
  expect(q("select name from sqlite_master where name like '%dup%'")).toEqual([]);
});

test("a new install gets the same tables", async () => {
  const q = await upgrade("");
  expect(q("select name from sqlite_master where name like 'uq_%' order by name")).toHaveLength(2);
});
