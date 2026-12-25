import type { DatabaseMigration } from "../database";

/**
 * Schema version 2: the gate cache (SYSTEM_DESIGN section 4.1), the shift
 * log and the columns the gate events need on the outbox (section 8.1).
 *
 * Times that are compared (windows, expiry, allowed-until) are INTEGER epoch
 * milliseconds; times that are only shown stay ISO text.
 */
export const gateCacheMigration: DatabaseMigration = {
  version: 2,
  name: "gate_cache",
  async up(transaction) {
    // Synced `passes`. `retired = 1` once a tombstone exists: the row stays
    // so a typed code can still say why it no longer works.
    await transaction.execute(
      `CREATE TABLE passes (
         id TEXT PRIMARY KEY NOT NULL,
         v INTEGER NOT NULL,
         type TEXT NOT NULL,
         status TEXT NOT NULL,
         unit_id TEXT NOT NULL,
         unit_label TEXT NOT NULL,
         guest_name TEXT,
         name_norm TEXT,
         host_name TEXT NOT NULL,
         company TEXT,
         party_size INTEGER NOT NULL DEFAULT 1,
         entry_rule TEXT NOT NULL,
         valid_from INTEGER NOT NULL,
         valid_until INTEGER NOT NULL,
         gate_code TEXT NOT NULL,
         gate_tag TEXT,
         note TEXT,
         schedule_role TEXT,
         schedule_day_mask INTEGER,
         arrive_from_min INTEGER,
         leave_by_min INTEGER,
         event_name TEXT,
         event_limit INTEGER,
         event_admitted INTEGER,
         event_mode TEXT,
         staff_photo_url TEXT,
         entries_used INTEGER NOT NULL DEFAULT 0,
         origin TEXT NOT NULL DEFAULT 'SERVER',
         created_at INTEGER,
         visits_this_month INTEGER,
         retired INTEGER NOT NULL DEFAULT 0
       )`,
    );
    await transaction.execute(
      "CREATE INDEX passes_gate_code ON passes (gate_code, retired)",
    );
    await transaction.execute("CREATE INDEX passes_unit ON passes (unit_id)");
    await transaction.execute(
      "CREATE INDEX passes_valid_until ON passes (retired, valid_until)",
    );
    await transaction.execute(
      "CREATE INDEX passes_name ON passes (name_norm)",
    );

    // Guest list of an event pass in guest-list mode.
    await transaction.execute(
      `CREATE TABLE event_guests (
         pass_id TEXT NOT NULL,
         position INTEGER NOT NULL,
         name TEXT NOT NULL,
         name_norm TEXT NOT NULL,
         plate TEXT,
         party_size INTEGER NOT NULL DEFAULT 1,
         arrived INTEGER NOT NULL DEFAULT 0,
         PRIMARY KEY (pass_id, position)
       )`,
    );

    await transaction.execute(
      `CREATE TABLE tombstones (
         pass_id TEXT PRIMARY KEY NOT NULL,
         v INTEGER NOT NULL,
         reason TEXT NOT NULL,
         at INTEGER NOT NULL,
         by_first_name TEXT
       )`,
    );

    await transaction.execute(
      `CREATE TABLE reserved_codes (
         gate_code TEXT PRIMARY KEY NOT NULL,
         unit_id TEXT NOT NULL,
         device_kid TEXT NOT NULL
       )`,
    );

    // Estate signing keys (`keys`) and resident device keys (`deviceKeys`).
    for (const keyTable of ["signing_keys", "device_keys"]) {
      await transaction.execute(
        `CREATE TABLE ${keyTable} (
           kid TEXT PRIMARY KEY NOT NULL,
           public_key TEXT NOT NULL,
           status TEXT NOT NULL,
           not_before INTEGER NOT NULL,
           not_after INTEGER NOT NULL
         )`,
      );
    }

    await transaction.execute(
      `CREATE TABLE units (
         id TEXT PRIMARY KEY NOT NULL,
         label TEXT NOT NULL,
         label_norm TEXT NOT NULL,
         street TEXT,
         residents_label TEXT NOT NULL,
         approvers_json TEXT NOT NULL,
         others_json TEXT NOT NULL,
         dial_code TEXT NOT NULL,
         access_paused INTEGER NOT NULL DEFAULT 0,
         pause_reason_label TEXT
       )`,
    );
    await transaction.execute("CREATE INDEX units_label ON units (label_norm)");

    await transaction.execute(
      `CREATE TABLE watchlist (
         id TEXT PRIMARY KEY NOT NULL,
         name_or_description TEXT NOT NULL,
         name_norm TEXT NOT NULL,
         phone_hash TEXT,
         plate_norm TEXT,
         reason TEXT NOT NULL,
         action TEXT NOT NULL,
         expires_at INTEGER
       )`,
    );
    await transaction.execute(
      "CREATE INDEX watchlist_name ON watchlist (name_norm)",
    );
    await transaction.execute(
      "CREATE INDEX watchlist_plate ON watchlist (plate_norm)",
    );

    // Visits: the synced `visitsInside` collection plus this phone's own
    // check-ins (`pending = 1` until the platform has every event of the
    // visit). A pending row keeps its local status against a pull.
    await transaction.execute(
      `CREATE TABLE visits_inside (
         id TEXT PRIMARY KEY NOT NULL,
         pass_id TEXT,
         walk_in_request_id TEXT,
         category TEXT NOT NULL,
         visitor_name TEXT NOT NULL,
         name_norm TEXT NOT NULL,
         company TEXT,
         unit_id TEXT NOT NULL,
         unit_label TEXT NOT NULL,
         party_size INTEGER NOT NULL DEFAULT 1,
         plate TEXT,
         plate_norm TEXT,
         id_held INTEGER NOT NULL DEFAULT 0,
         checked_in_at INTEGER NOT NULL,
         check_in_gate_id TEXT,
         allowed_until INTEGER,
         status TEXT NOT NULL,
         checked_out_at INTEGER,
         pending INTEGER NOT NULL DEFAULT 0
       )`,
    );
    await transaction.execute(
      "CREATE INDEX visits_status ON visits_inside (status, checked_in_at)",
    );
    await transaction.execute(
      "CREATE INDEX visits_pass ON visits_inside (pass_id)",
    );
    await transaction.execute(
      "CREATE INDEX visits_plate ON visits_inside (plate_norm)",
    );
    await transaction.execute(
      "CREATE INDEX visits_name ON visits_inside (name_norm)",
    );

    // Estate rules: one row, the record as it came.
    await transaction.execute(
      `CREATE TABLE rules (
         slot INTEGER PRIMARY KEY NOT NULL CHECK (slot = 1),
         record_json TEXT NOT NULL
       )`,
    );

    await transaction.execute(
      `CREATE TABLE announcements (
         id TEXT PRIMARY KEY NOT NULL,
         title TEXT NOT NULL,
         body TEXT NOT NULL,
         category TEXT NOT NULL,
         pin_until TEXT,
         sent_at TEXT NOT NULL
       )`,
    );

    // A full resync is collected here page by page and applied in one
    // transaction when its last page has arrived (section 6.2).
    await transaction.execute(
      `CREATE TABLE sync_staging (
         position INTEGER PRIMARY KEY AUTOINCREMENT,
         change_json TEXT NOT NULL
       )`,
    );

    // Device-origin: what happened at this gate (96 · Shift log). One row
    // per gate event, written in the event's transaction; `event_id` links
    // the row to its upload state in `outbox_events`.
    await transaction.execute(
      `CREATE TABLE shift_log (
         event_id TEXT PRIMARY KEY NOT NULL,
         at INTEGER NOT NULL,
         kind TEXT NOT NULL,
         filter TEXT,
         title TEXT NOT NULL,
         detail TEXT,
         guard_id TEXT,
         visit_id TEXT,
         pass_id TEXT,
         flags_json TEXT
       )`,
    );
    await transaction.execute("CREATE INDEX shift_log_at ON shift_log (at)");

    // Device-origin: handover notes written on this phone, for the next
    // guard's briefing when the platform's record has not synced.
    await transaction.execute(
      `CREATE TABLE handover_notes (
         shift_event_id TEXT PRIMARY KEY NOT NULL,
         gate_id TEXT NOT NULL,
         from_guard_first_name TEXT NOT NULL,
         ended_at TEXT NOT NULL,
         note TEXT,
         visitors_inside INTEGER NOT NULL DEFAULT 0
       )`,
    );

    // Gate-event envelope columns (section 8.1) and the label 94 lists.
    for (const column of [
      "shift_id TEXT",
      "pass_id TEXT",
      "visit_id TEXT",
      "deny_reason TEXT",
      "code_entered TEXT",
      "was_offline INTEGER NOT NULL DEFAULT 0",
      "label TEXT",
      "party_size INTEGER NOT NULL DEFAULT 0",
    ]) {
      await transaction.execute(
        `ALTER TABLE outbox_events ADD COLUMN ${column}`,
      );
    }
    await transaction.execute(
      "CREATE INDEX outbox_events_state ON outbox_events (state, device_seq)",
    );
    await transaction.execute(
      "CREATE INDEX outbox_events_pass ON outbox_events (pass_id, state)",
    );

    // A request that outlives its guard session (the handover of a shift
    // ended offline) carries the session token it must be sent with.
    await transaction.execute(
      "ALTER TABLE outbox_requests ADD COLUMN auth_token TEXT",
    );

    // Shift counters that were declared in version 1 gain the walk-in count.
    await transaction.execute(
      "ALTER TABLE guard_session ADD COLUMN walk_ins INTEGER NOT NULL DEFAULT 0",
    );
  },
};
