import type { Schema } from "@gatepass/api-client";
import type { DatabaseTransaction, SqlRow } from "../db/database";
import { getGateDatabase } from "../db/gateDatabaseHandle";

interface HandoverRow extends SqlRow {
  from_guard_first_name: string;
  ended_at: string;
  note: string | null;
  visitors_inside: number;
  incidents: number;
}

export interface StoredHandover {
  fromGuardFirstName: string;
  endedAt: string;
  note: string | null;
  visitorsInside: number;
  incidents: number;
}

/** `handover` collection: the latest handover per gate, for an offline briefing. */
export const handoverRepository = {
  latestForGate(gateId: string): StoredHandover | null {
    const handoverRow = getGateDatabase()
      ?.prepareQuery<HandoverRow>(
        `SELECT from_guard_first_name, ended_at, note, visitors_inside, incidents
         FROM handover WHERE gate_id = ? ORDER BY ended_at DESC LIMIT 1`,
      )
      .first([gateId]);
    if (!handoverRow) {
      return null;
    }
    return {
      fromGuardFirstName: handoverRow.from_guard_first_name,
      endedAt: handoverRow.ended_at,
      note: handoverRow.note,
      visitorsInside: handoverRow.visitors_inside,
      incidents: handoverRow.incidents,
    };
  },

  async applyUpsert(
    transaction: DatabaseTransaction,
    handoverRecord: Schema<"GuardSyncHandoverRecord">,
  ): Promise<void> {
    await transaction.execute(
      `INSERT INTO handover (id, gate_id, shift_id, from_guard_first_name,
         ended_at, note, visitors_inside, incidents)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         gate_id = excluded.gate_id,
         shift_id = excluded.shift_id,
         from_guard_first_name = excluded.from_guard_first_name,
         ended_at = excluded.ended_at,
         note = excluded.note,
         visitors_inside = excluded.visitors_inside,
         incidents = excluded.incidents`,
      [
        handoverRecord.id,
        handoverRecord.gateId,
        handoverRecord.shiftId,
        handoverRecord.fromGuardFirstName,
        handoverRecord.endedAt,
        handoverRecord.note ?? null,
        handoverRecord.visitorsInside,
        handoverRecord.totals.incidents,
      ],
    );
  },

  async applyDelete(
    transaction: DatabaseTransaction,
    handoverId: string,
  ): Promise<void> {
    await transaction.execute("DELETE FROM handover WHERE id = ?", [
      handoverId,
    ]);
  },
};
