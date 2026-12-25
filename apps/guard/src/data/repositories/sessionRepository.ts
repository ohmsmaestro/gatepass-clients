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
  },

  async clear(transaction: DatabaseTransaction): Promise<void> {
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
