import type { Schema } from "@gatepass/api-client";
import type {
  CachedGuard,
  CachedRosterShift,
  GuardRosterStatus,
  PickerShift,
} from "../../domain/roster/guardPicker";
import type { DatabaseTransaction, SqlRow } from "../db/database";
import { getGateDatabase } from "../db/gateDatabaseHandle";

interface GuardRow extends SqlRow {
  id: string;
  first_name: string;
  last_name: string;
  status: string;
  pin_set: number;
  pin_verifier: string | null;
  relief: number;
  roster_status: string | null;
  shift_today_json: string | null;
  picker_day: string | null;
}

interface RosterRow extends SqlRow {
  guard_id: string;
  gate_name: string;
  template_name: string | null;
  starts_at: string;
  ends_at: string;
  state: string;
}

/** A guard with what the PIN screen needs. */
export interface StoredGuard extends CachedGuard {
  /** Argon2id encoded hash; `null` until the guard list has synced one. */
  pinVerifier: string | null;
}

function parseShiftToday(shiftTodayJson: string | null): PickerShift | null {
  if (shiftTodayJson === null) {
    return null;
  }
  try {
    return JSON.parse(shiftTodayJson) as PickerShift;
  } catch {
    return null;
  }
}

function toStoredGuard(guardRow: GuardRow): StoredGuard {
  return {
    id: guardRow.id,
    firstName: guardRow.first_name,
    lastName: guardRow.last_name,
    isActive: guardRow.status !== "REMOVED",
    hasPin: guardRow.pin_set === 1,
    isAwaitingPinReset: guardRow.status === "PIN_RESET",
    isRelief: guardRow.relief === 1,
    pinVerifier: guardRow.pin_verifier,
    pickerSnapshot:
      guardRow.roster_status !== null && guardRow.picker_day !== null
        ? {
            dayKey: guardRow.picker_day,
            rosterStatus: guardRow.roster_status as GuardRosterStatus,
            shiftToday: parseShiftToday(guardRow.shift_today_json),
          }
        : null,
  };
}

const GUARD_COLUMNS = `id, first_name, last_name, status, pin_set, pin_verifier,
  relief, roster_status, shift_today_json, picker_day`;

/** `guards` and `roster`: the cached guard list (GuardRepo, RosterRepo). */
export const guardRepository = {
  /** Every cached guard; empty while no database is open. */
  list(): StoredGuard[] {
    const guardRows =
      getGateDatabase()
        ?.prepareQuery<GuardRow>(
          `SELECT ${GUARD_COLUMNS} FROM guards ORDER BY first_name, last_name`,
        )
        .all() ?? [];
    return guardRows.map(toStoredGuard);
  },

  byId(guardId: string): StoredGuard | null {
    const guardRow = getGateDatabase()
      ?.prepareQuery<GuardRow>(
        `SELECT ${GUARD_COLUMNS} FROM guards WHERE id = ?`,
      )
      .first([guardId]);
    return guardRow ? toStoredGuard(guardRow) : null;
  },

  /** ISO-8601 time the guard last set the shift PIN; `null` when not synced. */
  pinSetAt(guardId: string): string | null {
    return (
      getGateDatabase()
        ?.prepareQuery<{ pin_set_at: string | null }>(
          "SELECT pin_set_at FROM guards WHERE id = ?",
        )
        .first([guardId])?.pin_set_at ?? null
    );
  },

  rosterShifts(): CachedRosterShift[] {
    const rosterRows =
      getGateDatabase()
        ?.prepareQuery<RosterRow>(
          `SELECT guard_id, gate_name, template_name, starts_at, ends_at, state
           FROM roster ORDER BY starts_at`,
        )
        .all() ?? [];
    return rosterRows.map((rosterRow) => ({
      guardId: rosterRow.guard_id,
      gateName: rosterRow.gate_name,
      templateName: rosterRow.template_name,
      startsAt: rosterRow.starts_at,
      endsAt: rosterRow.ends_at,
      state: rosterRow.state,
    }));
  },

  /**
   * Stores the answer of `GET /guard/guards`. It is the whole list, so a
   * guard it leaves out has been removed. PIN verifiers are kept: they come
   * from the `guards` collection only.
   */
  async replacePickerList(
    transaction: DatabaseTransaction,
    pickerItems: readonly Schema<"GuardGuardPickerItem">[],
    dayKey: string,
  ): Promise<void> {
    for (const pickerItem of pickerItems) {
      const shiftToday: PickerShift | null = pickerItem.shiftToday
        ? {
            gateName: pickerItem.shiftToday.gateName,
            templateName: pickerItem.shiftToday.templateName ?? null,
            startsAt: pickerItem.shiftToday.startsAt,
            endsAt: pickerItem.shiftToday.endsAt,
            signedOutAt: pickerItem.shiftToday.signedOutAt ?? null,
          }
        : null;
      await transaction.execute(
        `INSERT INTO guards (id, first_name, last_name, role, status, pin_set,
           relief, roster_status, shift_today_json, picker_day)
         VALUES (?, ?, ?, ?, 'ACTIVE', ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           first_name = excluded.first_name,
           last_name = excluded.last_name,
           role = excluded.role,
           pin_set = excluded.pin_set,
           relief = excluded.relief,
           roster_status = excluded.roster_status,
           shift_today_json = excluded.shift_today_json,
           picker_day = excluded.picker_day`,
        [
          pickerItem.id,
          pickerItem.firstName,
          pickerItem.lastName,
          pickerItem.role,
          pickerItem.pinSet ? 1 : 0,
          pickerItem.relief ? 1 : 0,
          pickerItem.rosterStatus,
          shiftToday ? JSON.stringify(shiftToday) : null,
          dayKey,
        ],
      );
    }
    const listedIds = pickerItems.map((pickerItem) => pickerItem.id);
    if (listedIds.length === 0) {
      await transaction.execute("DELETE FROM guards");
      return;
    }
    await transaction.execute(
      `DELETE FROM guards WHERE id NOT IN (${listedIds.map(() => "?").join(", ")})`,
      listedIds,
    );
  },

  /** `guards` collection upsert: the record that carries the PIN verifier. */
  async applyGuardUpsert(
    transaction: DatabaseTransaction,
    guardRecord: Schema<"GuardSyncGuardRecord">,
  ): Promise<void> {
    await transaction.execute(
      `INSERT INTO guards (id, first_name, last_name, role, status, pin_set,
         pin_verifier, pin_set_at, relief)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         first_name = excluded.first_name,
         last_name = excluded.last_name,
         role = excluded.role,
         status = excluded.status,
         pin_set = excluded.pin_set,
         pin_verifier = excluded.pin_verifier,
         pin_set_at = excluded.pin_set_at,
         relief = excluded.relief`,
      [
        guardRecord.id,
        guardRecord.firstName,
        guardRecord.lastName,
        guardRecord.role,
        guardRecord.status,
        guardRecord.pinSet ? 1 : 0,
        guardRecord.pinVerifier ?? null,
        guardRecord.pinSetAt ?? null,
        guardRecord.relief ? 1 : 0,
      ],
    );
  },

  async applyGuardDelete(
    transaction: DatabaseTransaction,
    guardId: string,
  ): Promise<void> {
    await transaction.execute("DELETE FROM guards WHERE id = ?", [guardId]);
  },

  async applyRosterUpsert(
    transaction: DatabaseTransaction,
    rosterShift: Schema<"GuardRosterShift">,
  ): Promise<void> {
    await transaction.execute(
      `INSERT INTO roster (id, guard_id, gate_id, gate_name, template_name,
         starts_at, ends_at, state)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         guard_id = excluded.guard_id,
         gate_id = excluded.gate_id,
         gate_name = excluded.gate_name,
         template_name = excluded.template_name,
         starts_at = excluded.starts_at,
         ends_at = excluded.ends_at,
         state = excluded.state`,
      [
        rosterShift.id,
        rosterShift.guardId,
        rosterShift.gateId,
        rosterShift.gateName,
        rosterShift.templateName ?? null,
        rosterShift.startsAt,
        rosterShift.endsAt,
        rosterShift.state,
      ],
    );
  },

  async applyRosterDelete(
    transaction: DatabaseTransaction,
    rosterShiftId: string,
  ): Promise<void> {
    await transaction.execute("DELETE FROM roster WHERE id = ?", [
      rosterShiftId,
    ]);
  },

  /** A full resync drops the synced rows before the snapshot is applied. */
  async clearSyncedRows(transaction: DatabaseTransaction): Promise<void> {
    await transaction.execute("DELETE FROM roster");
    await transaction.execute("DELETE FROM handover");
    await transaction.execute("UPDATE guards SET pin_verifier = NULL");
  },
};
