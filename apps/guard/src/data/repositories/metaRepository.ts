import type { DatabaseTransaction } from "../db/database";
import { getGateDatabase } from "../db/gateDatabaseHandle";

/** The estate and gate this phone is bound to (enrol response). */
export interface EnrolledEstate {
  id: string;
  code: string;
  name: string;
  area: string;
  officePhone: string;
  officeHoursLabel: string | null;
  timezone: string;
}

export interface EnrolledGate {
  id: string;
  name: string;
  descriptor: string | null;
  tag: string;
}

/** Typed singletons of the `meta` table (SYSTEM_DESIGN section 4.2). */
interface MetaValues {
  device_id: string;
  estate: EnrolledEstate;
  gate: EnrolledGate;
  /** Cursor of the guard-list pull; the sync engine keeps its own `sync_cursor`. */
  guard_directory_cursor: string;
  last_sync_at: string;
  clock_offset_ms: number;
  device_seq: number;
}

export type MetaKey = keyof MetaValues;

export const metaRepository = {
  get<Key extends MetaKey>(key: Key): MetaValues[Key] | null {
    const metaRow = getGateDatabase()
      ?.prepareQuery<{ value: string }>("SELECT value FROM meta WHERE key = ?")
      .first([key]);
    if (!metaRow) {
      return null;
    }
    try {
      return JSON.parse(metaRow.value) as MetaValues[Key];
    } catch {
      return null;
    }
  },

  async set<Key extends MetaKey>(
    transaction: DatabaseTransaction,
    key: Key,
    value: MetaValues[Key],
  ): Promise<void> {
    await transaction.execute(
      `INSERT INTO meta (key, value) VALUES (?, ?)
       ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
      [key, JSON.stringify(value)],
    );
  },

  async remove(transaction: DatabaseTransaction, key: MetaKey): Promise<void> {
    await transaction.execute("DELETE FROM meta WHERE key = ?", [key]);
  },

  /** The next value of the device's monotonically increasing sequence. */
  async nextDeviceSequence(transaction: DatabaseTransaction): Promise<number> {
    const sequenceRows = await transaction.query<{ value: string }>(
      "SELECT value FROM meta WHERE key = 'device_seq'",
    );
    const nextSequence = Number(sequenceRows[0]?.value ?? 0) + 1;
    await metaRepository.set(transaction, "device_seq", nextSequence);
    return nextSequence;
  },
};
