// Typed by hand: the installed @types/node is older than the Node that runs the tests
const { DatabaseSync } = require("node:sqlite") as { DatabaseSync: new (path: string, options: object) => any };

/** The few calls Drizzle's expo-sqlite driver makes, answered by Node's SQLite. */
export function openTestDatabase() {
  const raw = new DatabaseSync(":memory:", { enableForeignKeyConstraints: false });
  return {
    raw,
    prepareSync(sql: string) {
      const run = (params: any[], asArrays: boolean) => {
        const stmt = raw.prepare(sql);
        stmt.setReturnArrays(asArrays);
        const values = params.map((p) => (typeof p === "boolean" ? Number(p) : p));
        if (stmt.columns().length) {
          const rows = stmt.all(...values);
          return { changes: 0, lastInsertRowId: 0, getAllSync: () => rows, getFirstSync: () => rows[0] };
        }
        const { changes, lastInsertRowid } = stmt.run(...values);
        return { changes, lastInsertRowId: lastInsertRowid, getAllSync: () => [], getFirstSync: () => null };
      };
      return {
        executeSync: (params: any[]) => run(params, false),
        executeForRawResultSync: (params: any[]) => run(params, true),
      };
    },
  };
}
