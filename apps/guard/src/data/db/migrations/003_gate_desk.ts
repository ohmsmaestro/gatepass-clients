import type { DatabaseMigration } from "../database";

/**
 * Schema version 3: the device-origin tables behind the walk-in, capture,
 * timer and emergency flows (SYSTEM_DESIGN section 4.2). All additive.
 *
 * Times that are compared are INTEGER epoch milliseconds of the trusted
 * clock; times that are only shown stay ISO text.
 */
export const gateDeskMigration: DatabaseMigration = {
  version: 3,
  name: "gate_desk",
  async up(transaction) {
    // Photos and voice notes waiting to upload. `owner_id` is the gate
    // event or the queued request the file belongs to; `file_id` is the
    // platform's id once `POST /guard/files` has answered.
    await transaction.execute(
      `CREATE TABLE media_files (
         id TEXT PRIMARY KEY NOT NULL,
         kind TEXT NOT NULL,
         local_path TEXT NOT NULL,
         content_type TEXT NOT NULL,
         size_bytes INTEGER,
         captured_at INTEGER NOT NULL,
         delete_on INTEGER NOT NULL,
         owner_kind TEXT,
         owner_id TEXT,
         file_id TEXT,
         state TEXT NOT NULL DEFAULT 'LOCAL',
         attempts INTEGER NOT NULL DEFAULT 0
       )`,
    );
    await transaction.execute(
      "CREATE INDEX media_files_state ON media_files (state, captured_at)",
    );

    // The walk-in in progress: the draft of the form (`status = 'DRAFT'`),
    // then the live request. `id` is the phone's; `server_id` the
    // platform's once the request exists there. `offline = 1` when the
    // resident was asked by voice call with no signal.
    await transaction.execute(
      `CREATE TABLE walk_in_requests (
         id TEXT PRIMARY KEY NOT NULL,
         server_id TEXT,
         unit_id TEXT,
         unit_label TEXT,
         host_first_name TEXT,
         visitor_name TEXT NOT NULL DEFAULT '',
         purpose TEXT,
         id_type TEXT,
         photo_media_id TEXT,
         status TEXT NOT NULL DEFAULT 'DRAFT',
         requested_at INTEGER,
         call_at INTEGER,
         household_at INTEGER,
         expires_at INTEGER,
         decided_by_first_name TEXT,
         decided_via TEXT,
         deny_reason TEXT,
         offline INTEGER NOT NULL DEFAULT 0,
         updated_at INTEGER NOT NULL
       )`,
    );
    await transaction.execute(
      "CREATE INDEX walk_in_requests_status ON walk_in_requests (status)",
    );

    // Delivery and overstay timers; `fired = 1` once the alarm has sounded,
    // so it sounds once per visit across restarts.
    await transaction.execute(
      `CREATE TABLE timers (
         id TEXT PRIMARY KEY NOT NULL,
         kind TEXT NOT NULL,
         ref_id TEXT NOT NULL,
         fires_at_wall INTEGER NOT NULL,
         fired INTEGER NOT NULL DEFAULT 0,
         notification_id TEXT
       )`,
    );
    await transaction.execute("CREATE INDEX timers_ref ON timers (ref_id)");

    // Emergency alerts. `id` is the `Idempotency-Key` of every attempt on
    // every path. `direction`: OUTGOING = raised on this phone, INCOMING =
    // raised at another gate and shown here.
    await transaction.execute(
      `CREATE TABLE sos_alerts (
         id TEXT PRIMARY KEY NOT NULL,
         direction TEXT NOT NULL DEFAULT 'OUTGOING',
         incident_id TEXT,
         reference TEXT,
         type TEXT NOT NULL,
         guard_id TEXT,
         hold_ms INTEGER NOT NULL DEFAULT 0,
         raised_at INTEGER NOT NULL,
         state TEXT NOT NULL,
         gate_name TEXT,
         raised_by_first_name TEXT,
         recipients_json TEXT NOT NULL DEFAULT '[]'
       )`,
    );
    await transaction.execute(
      "CREATE INDEX sos_alerts_state ON sos_alerts (direction, state)",
    );
  },
};
