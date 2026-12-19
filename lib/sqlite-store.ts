import fs from "node:fs";
import path from "node:path";

/**
 * Node.js 24 native SQLite (WAL mode) persistence mirror.
 * Persists structured snapshots and revision audit logs into data/tuntun-db.sqlite
 * without adding external native build dependencies.
 */
export function syncSqliteSnapshot(payload: unknown, mode: string, revision: number): void {
  try {
    // Dynamic require avoids bundler static resolution issues while using Node 24 built-in node:sqlite
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const sqlite = require("node:sqlite") as { DatabaseSync: new (p: string) => any };
    const dir = path.join(process.cwd(), "data");
    fs.mkdirSync(dir, { recursive: true });
    const dbPath = path.join(dir, "tuntun-db.sqlite");
    const con = new sqlite.DatabaseSync(dbPath);
    try {
      con.exec("PRAGMA journal_mode=WAL;");
      con.exec(`
        CREATE TABLE IF NOT EXISTS state_snapshots (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          revision INTEGER NOT NULL,
          mode TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          payload TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS audit_log (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          revision INTEGER NOT NULL,
          mode TEXT NOT NULL,
          created_at TEXT NOT NULL
        );
      `);
      const now = new Date().toISOString();
      con.prepare("INSERT INTO state_snapshots(revision, mode, updated_at, payload) VALUES(?,?,?,?)")
        .run(revision, mode, now, JSON.stringify(payload));
      con.prepare("INSERT INTO audit_log(revision, mode, created_at) VALUES(?,?,?)")
        .run(revision, mode, now);
    } finally {
      con.close();
    }
  } catch {
    // Graceful fallback if running on an older Node runtime without node:sqlite
  }
}
