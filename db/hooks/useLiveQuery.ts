import { addDatabaseChangeListener } from "expo-sqlite";
import { getTableName, type Table } from "drizzle-orm";
import type { AnySQLiteSelect } from "drizzle-orm/sqlite-core";
import { useEffect, useState } from "react";

const GATHER_MS = 100;

/**
 * Drizzle's useLiveQuery, except that a burst of changes counts as one. SQLite reports every row, and
 * asking again for each of the thousands that sync or a new feed can bring freezes the app for minutes.
 */
export function useLiveQuery<T extends Pick<AnySQLiteSelect, "_" | "then">>(query: T, deps: unknown[] = []) {
  const [result, setResult] = useState<{ data: Awaited<T>; updatedAt?: Date }>({ data: [] as Awaited<T> });

  useEffect(() => {
    const table = getTableName((query as unknown as { config: { table: Table } }).config.table);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;
    const ask = () => {
      timer = undefined;
      query.then(
        (data) => { if (!gone) setResult({ data: data as Awaited<T>, updatedAt: new Date() }); },
        (e) => console.warn("[db]", e),
      );
    };
    ask();
    const listener = addDatabaseChangeListener(({ tableName }) => {
      if (tableName === table) timer ??= setTimeout(ask, GATHER_MS);
    });
    return () => {
      gone = true;
      clearTimeout(timer);
      listener.remove();
    };
  }, deps);

  return result;
}
