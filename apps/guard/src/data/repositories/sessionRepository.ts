import type { DatabaseTransaction, SqlRow } from "../db/database";
import { getGateDatabase } from "../db/gateDatabaseHandle";

/** `SIGNED_IN` = on the briefing (73); `ON_SHIFT` = "Begin shift" was pressed. */
export type GuardSessionState = "SIGNED_IN" | "ON_SHIFT";

/** Who is on the phone (SessionRepo; SYSTEM_DESIGN section 4.2). */
export interface StoredGuardSession {
  guardId: string;
  guardFirstName: string;
  guardLastName: string;
  /** Rostered shift id, or the server's id once the shift has started. */
  shiftId: string | null;
  isRostered: boolean;
  rosteredStart: string | null;
  rosteredEnd: string | null;
  signedInAt: string;
  startedAt: string | null;
  state: GuardSessionState;
  /** True while the session has no guard token because the PIN was checked offline. */
  isSignedInOffline: boolean;
}

interface SessionRow extends SqlRow {
  guard_id: string;
  guard_first_name: string;
  guard_last_name: string;
  shift_id: string | null;
  rostered: number;
  rostered_start: string | null;
  rostered_end: string | null;
  signed_in_at: string;
  started_at: string | null;
  state: string;
  signed_in_offline: number;
}

/** `meta` key of the counters of a shift whose guard left the phone before it ended. */
const KEPT_COUNTERS_KEY = "kept_shift_counters";

interface KeptCountersRow extends SqlRow {
  guard_id: string;
  shift_id: string;
  entries: number;
  exits: number;
  denied: number;
  incidents: number;
  walk_ins: number;
}

function parseKeptCounters(text: string | undefined): KeptCountersRow | null {
  if (text === undefined) {
    return null;
  }
  try {
    const parsed = JSON.parse(text) as Partial<KeptCountersRow> | null;
    return parsed !== null &&
      typeof parsed.guard_id === "string" &&
      typeof parsed.shift_id === "string"
      ? {
          guard_id: parsed.guard_id,
          shift_id: parsed.shift_id,
          entries: Number(parsed.entries) || 0,
          exits: Number(parsed.exits) || 0,
          denied: Number(parsed.denied) || 0,
          incidents: Number(parsed.incidents) || 0,
          walk_ins: Number(parsed.walk_ins) || 0,
        }
      : null;
  } catch {
    return null;
  }
}

/**
 * Adds the counters that `clear` put aside to the session row, once that
 * row is the same guard on the same shift. They are used once.
 */
async function restoreShiftCounters(
  transaction: DatabaseTransaction,
  session: StoredGuardSession,
): Promise<void> {
  if (session.shiftId === null) {
    return;
  }
  const keptRows = await transaction.query<{ value: string }>(
    "SELECT value FROM meta WHERE key = ?",
    [KEPT_COUNTERS_KEY],
  );
  const kept = parseKeptCounters(keptRows[0]?.value);
  if (kept === null) {
    return;
  }
  const isSameShift =
    kept.guard_id === session.guardId && kept.shift_id === session.shiftId;
  if (isSameShift) {
    await transaction.execute(
      `UPDATE guard_session SET entries = entries + ?, exits = exits + ?,
         denied = denied + ?, incidents = incidents + ?, walk_ins = walk_ins + ?
       WHERE slot = 1`,
      [kept.entries, kept.exits, kept.denied, kept.incidents, kept.walk_ins],
    );
  } else if (session.state !== "ON_SHIFT") {
    // On the briefing the row may still carry the rostered id; wait for the
    // shift's own id before deciding the kept counters belong to another one.
    return;
  }
  // Used, or another shift has started on this phone: the kept counters are over.
  await transaction.execute("DELETE FROM meta WHERE key = ?", [
    KEPT_COUNTERS_KEY,
  ]);
}

export const sessionRepository = {
  current(): StoredGuardSession | null {
    const sessionRow = getGateDatabase()
      ?.prepareQuery<SessionRow>(
        `SELECT guard_id, guard_first_name, guard_last_name, shift_id, rostered,
           rostered_start, rostered_end, signed_in_at, started_at, state,
           signed_in_offline
         FROM guard_session WHERE slot = 1`,
      )
      .first();
    if (!sessionRow) {
      return null;
    }
    return {
      guardId: sessionRow.guard_id,
      guardFirstName: sessionRow.guard_first_name,
      guardLastName: sessionRow.guard_last_name,
      shiftId: sessionRow.shift_id,
      isRostered: sessionRow.rostered === 1,
      rosteredStart: sessionRow.rostered_start,
      rosteredEnd: sessionRow.rostered_end,
      signedInAt: sessionRow.signed_in_at,
      startedAt: sessionRow.started_at,
      state: sessionRow.state === "ON_SHIFT" ? "ON_SHIFT" : "SIGNED_IN",
      isSignedInOffline: sessionRow.signed_in_offline === 1,
    };
  },

  /**
   * Stores the session: one guard at a time is on the phone. The shift
   * counters are not part of `StoredGuardSession`: they stay while the same
   * guard's row is updated and start at zero for another guard.
   */
  async save(
    transaction: DatabaseTransaction,
    session: StoredGuardSession,
  ): Promise<void> {
    await transaction.execute(
      "DELETE FROM guard_session WHERE guard_id <> ?",
      [session.guardId],
    );
    await transaction.execute(
      `INSERT INTO guard_session (slot, guard_id, guard_first_name,
         guard_last_name, shift_id, rostered, rostered_start, rostered_end,
         signed_in_at, started_at, state, signed_in_offline)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (slot) DO UPDATE SET
         guard_first_name = excluded.guard_first_name,
         guard_last_name = excluded.guard_last_name,
         shift_id = excluded.shift_id,
         rostered = excluded.rostered,
         rostered_start = excluded.rostered_start,
         rostered_end = excluded.rostered_end,
         signed_in_at = excluded.signed_in_at,
         started_at = excluded.started_at,
         state = excluded.state,
         signed_in_offline = excluded.signed_in_offline`,
      [
        session.guardId,
        session.guardFirstName,
        session.guardLastName,
        session.shiftId,
        session.isRostered ? 1 : 0,
        session.rosteredStart,
        session.rosteredEnd,
        session.signedInAt,
        session.startedAt,
        session.state,
        session.isSignedInOffline ? 1 : 0,
      ],
    );
    await restoreShiftCounters(transaction, session);
  },

  /**
   * Forgets the guard on this phone. The counters of a shift that has not
   * ended are put aside, so the same guard signing in again to the same shift
   * (after a lock, a forced sign-out or a PIN reset) carries on counting and
   * 98 · Hand over shows what 99 · Shift ended will. `hasShiftEnded` drops
   * them: the next shift starts at zero.
   */
  async clear(
    transaction: DatabaseTransaction,
    options: { hasShiftEnded?: boolean } = {},
  ): Promise<void> {
    if (options.hasShiftEnded === true) {
      await transaction.execute("DELETE FROM meta WHERE key = ?", [
        KEPT_COUNTERS_KEY,
      ]);
    } else {
      const counterRows = await transaction.query<KeptCountersRow>(
        `SELECT guard_id, shift_id, entries, exits, denied, incidents, walk_ins
         FROM guard_session WHERE slot = 1 AND shift_id IS NOT NULL`,
      );
      const counterRow = counterRows[0];
      if (counterRow !== undefined) {
        await transaction.execute(
          `INSERT INTO meta (key, value) VALUES (?, ?)
           ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
          [KEPT_COUNTERS_KEY, JSON.stringify(counterRow)],
        );
      }
    }
    await transaction.execute("DELETE FROM guard_session");
  },

  /** A correct PIN today: read by "Arrived" on 98. */
  async markSeenToday(
    transaction: DatabaseTransaction,
    guardId: string,
    dayKey: string,
    seenAt: string,
  ): Promise<void> {
    await transaction.execute(
      `INSERT INTO seen_today (guard_id, day, at) VALUES (?, ?, ?)
       ON CONFLICT (guard_id, day) DO UPDATE SET at = excluded.at`,
      [guardId, dayKey, seenAt],
    );
    await transaction.execute("DELETE FROM seen_today WHERE day <> ?", [
      dayKey,
    ]);
  },
};
