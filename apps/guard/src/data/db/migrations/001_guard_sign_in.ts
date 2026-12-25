import type { DatabaseMigration } from "../database";

/**
 * Schema version 1: what enrolment, the guard picker, PIN sign-in, the lock
 * and the start of a shift need (SYSTEM_DESIGN section 4). The pass, visit
 * and media tables arrive with their own migrations.
 */
export const guardSignInMigration: DatabaseMigration = {
  version: 1,
  name: "guard_sign_in",
  async up(transaction) {
    // Device-origin singletons: device id, estate, gate, cursors, clock.
    await transaction.execute(
      `CREATE TABLE meta (
         key TEXT PRIMARY KEY NOT NULL,
         value TEXT NOT NULL
       )`,
    );

    // Synced `guards` collection, plus the last `GET /guard/guards` answer.
    await transaction.execute(
      `CREATE TABLE guards (
         id TEXT PRIMARY KEY NOT NULL,
         first_name TEXT NOT NULL,
         last_name TEXT NOT NULL,
         role TEXT NOT NULL,
         status TEXT NOT NULL,
         pin_set INTEGER NOT NULL DEFAULT 0,
         pin_verifier TEXT,
         pin_set_at TEXT,
         relief INTEGER NOT NULL DEFAULT 0,
         roster_status TEXT,
         shift_today_json TEXT,
         picker_day TEXT
       )`,
    );

    // Synced `roster` collection: rostered shifts for the next 7 days.
    await transaction.execute(
      `CREATE TABLE roster (
         id TEXT PRIMARY KEY NOT NULL,
         guard_id TEXT NOT NULL,
         gate_id TEXT NOT NULL,
         gate_name TEXT NOT NULL,
         template_name TEXT,
         starts_at TEXT NOT NULL,
         ends_at TEXT NOT NULL,
         state TEXT NOT NULL
       )`,
    );
    await transaction.execute(
      "CREATE INDEX roster_guard_start ON roster (guard_id, starts_at)",
    );

    // Synced `handover` collection: the latest handover per gate.
    await transaction.execute(
      `CREATE TABLE handover (
         id TEXT PRIMARY KEY NOT NULL,
         gate_id TEXT NOT NULL,
         shift_id TEXT NOT NULL,
         from_guard_first_name TEXT NOT NULL,
         ended_at TEXT NOT NULL,
         note TEXT,
         visitors_inside INTEGER NOT NULL DEFAULT 0,
         incidents INTEGER NOT NULL DEFAULT 0
       )`,
    );

    // Who is on the phone. One row.
    await transaction.execute(
      `CREATE TABLE guard_session (
         slot INTEGER PRIMARY KEY CHECK (slot = 1),
         guard_id TEXT NOT NULL,
         guard_first_name TEXT NOT NULL,
         guard_last_name TEXT NOT NULL,
         shift_id TEXT,
         rostered INTEGER NOT NULL DEFAULT 0,
         rostered_start TEXT,
         rostered_end TEXT,
         signed_in_at TEXT NOT NULL,
         started_at TEXT,
         state TEXT NOT NULL,
         signed_in_offline INTEGER NOT NULL DEFAULT 0,
         entries INTEGER NOT NULL DEFAULT 0,
         exits INTEGER NOT NULL DEFAULT 0,
         denied INTEGER NOT NULL DEFAULT 0,
         incidents INTEGER NOT NULL DEFAULT 0
       )`,
    );

    // The PIN lock of the phone. One row.
    await transaction.execute(
      `CREATE TABLE lockout (
         slot INTEGER PRIMARY KEY CHECK (slot = 1),
         failed_attempts INTEGER NOT NULL DEFAULT 0,
         lock_level INTEGER NOT NULL DEFAULT 0,
         lock_duration_seconds INTEGER,
         locked_until_elapsed REAL,
         locked_until_wall REAL,
         persisted_elapsed REAL,
         persisted_wall REAL,
         locked_at TEXT,
         reported INTEGER NOT NULL DEFAULT 1
       )`,
    );

    // Guards who entered a correct PIN today, for "Arrived" on 98.
    await transaction.execute(
      `CREATE TABLE seen_today (
         guard_id TEXT NOT NULL,
         day TEXT NOT NULL,
         at TEXT NOT NULL,
         PRIMARY KEY (guard_id, day)
       )`,
    );

    // Gate events for `POST /guard/events/batch`.
    await transaction.execute(
      `CREATE TABLE outbox_events (
         event_id TEXT PRIMARY KEY NOT NULL,
         device_seq INTEGER NOT NULL UNIQUE,
         type TEXT NOT NULL,
         guard_id TEXT,
         payload_json TEXT NOT NULL,
         device_time TEXT NOT NULL,
         state TEXT NOT NULL DEFAULT 'PENDING',
         attempts INTEGER NOT NULL DEFAULT 0,
         next_attempt_at TEXT,
         result_json TEXT
       )`,
    );

    // Idempotent requests that are not gate events.
    await transaction.execute(
      `CREATE TABLE outbox_requests (
         id TEXT PRIMARY KEY NOT NULL,
         method TEXT NOT NULL,
         path TEXT NOT NULL,
         body_json TEXT,
         depends_on_json TEXT NOT NULL DEFAULT '[]',
         label TEXT NOT NULL,
         created_at TEXT NOT NULL,
         state TEXT NOT NULL DEFAULT 'PENDING',
         attempts INTEGER NOT NULL DEFAULT 0,
         next_attempt_at TEXT,
         result_json TEXT
       )`,
    );
  },
};
