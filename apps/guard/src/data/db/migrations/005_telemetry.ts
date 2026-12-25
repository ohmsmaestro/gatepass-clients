import type { DatabaseMigration } from "../database";

/**
 * Schema version 5: what the phone keeps about itself (SYSTEM_DESIGN
 * section 21, GRD-126). Device-origin tables, all additive.
 *
 * None of them has a column for a name, a plate, a code, a PIN or a token:
 * the log holds codes and trace ids, the metrics hold numbers, and an
 * analytics event holds enum-like properties only.
 */
export const telemetryMigration: DatabaseMigration = {
  version: 5,
  name: "telemetry",
  async up(transaction) {
    // The ring-buffer log: the last 5,000 lines.
    await transaction.execute(
      `CREATE TABLE local_log (
         position INTEGER PRIMARY KEY AUTOINCREMENT,
         at INTEGER NOT NULL,
         level TEXT NOT NULL,
         component TEXT NOT NULL,
         code TEXT NOT NULL,
         status INTEGER,
         trace_id TEXT
       )`,
    );
    // One row per metric and label ("verify_ms", "QR.ALLOW"): a running
    // summary, sent as a compact summary once the platform takes it.
    await transaction.execute(
      `CREATE TABLE metrics (
         name TEXT NOT NULL,
         label TEXT NOT NULL DEFAULT '',
         sample_count INTEGER NOT NULL DEFAULT 0,
         total REAL NOT NULL DEFAULT 0,
         minimum REAL,
         maximum REAL,
         last_value REAL,
         updated_at INTEGER NOT NULL,
         PRIMARY KEY (name, label)
       )`,
    );
    // Analytics events of PRD section 9, queued offline.
    await transaction.execute(
      `CREATE TABLE analytics_events (
         position INTEGER PRIMARY KEY AUTOINCREMENT,
         name TEXT NOT NULL,
         at INTEGER NOT NULL,
         guard_hash TEXT,
         properties_json TEXT NOT NULL
       )`,
    );
  },
};
