import { type LockoutState, OPEN_LOCKOUT } from "../../domain/pin/lockout";
import type { DatabaseTransaction, SqlRow } from "../db/database";
import { getGateDatabase } from "../db/gateDatabaseHandle";

interface LockoutRow extends SqlRow {
  failed_attempts: number;
  lock_level: number;
  lock_duration_seconds: number | null;
  locked_until_elapsed: number | null;
  locked_until_wall: number | null;
  persisted_elapsed: number | null;
  persisted_wall: number | null;
  locked_at: string | null;
  reported: number;
}

/** The single `lockout` row: it survives an app kill and a reboot. */
export const lockoutRepository = {
  read(): LockoutState {
    const lockoutRow = getGateDatabase()
      ?.prepareQuery<LockoutRow>(
        `SELECT failed_attempts, lock_level, lock_duration_seconds,
           locked_until_elapsed, locked_until_wall, persisted_elapsed,
           persisted_wall, locked_at, reported
         FROM lockout WHERE slot = 1`,
      )
      .first();
    if (!lockoutRow) {
      return OPEN_LOCKOUT;
    }
    const hasLock =
      lockoutRow.lock_duration_seconds !== null &&
      lockoutRow.locked_until_elapsed !== null &&
      lockoutRow.locked_until_wall !== null;
    return {
      failedAttempts: lockoutRow.failed_attempts,
      lockLevel: lockoutRow.lock_level,
      isReported: lockoutRow.reported === 1,
      lock: hasLock
        ? {
            durationSeconds: lockoutRow.lock_duration_seconds ?? 0,
            untilElapsedMilliseconds: lockoutRow.locked_until_elapsed ?? 0,
            untilWallMilliseconds: lockoutRow.locked_until_wall ?? 0,
            persistedElapsedMilliseconds: lockoutRow.persisted_elapsed ?? 0,
            persistedWallMilliseconds: lockoutRow.persisted_wall ?? 0,
            lockedAt: lockoutRow.locked_at ?? "",
          }
        : null,
    };
  },

  async write(
    transaction: DatabaseTransaction,
    lockoutState: LockoutState,
  ): Promise<void> {
    const activeLock = lockoutState.lock;
    await transaction.execute(
      `INSERT INTO lockout (slot, failed_attempts, lock_level,
         lock_duration_seconds, locked_until_elapsed, locked_until_wall,
         persisted_elapsed, persisted_wall, locked_at, reported)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (slot) DO UPDATE SET
         failed_attempts = excluded.failed_attempts,
         lock_level = excluded.lock_level,
         lock_duration_seconds = excluded.lock_duration_seconds,
         locked_until_elapsed = excluded.locked_until_elapsed,
         locked_until_wall = excluded.locked_until_wall,
         persisted_elapsed = excluded.persisted_elapsed,
         persisted_wall = excluded.persisted_wall,
         locked_at = excluded.locked_at,
         reported = excluded.reported`,
      [
        lockoutState.failedAttempts,
        lockoutState.lockLevel,
        activeLock?.durationSeconds ?? null,
        activeLock?.untilElapsedMilliseconds ?? null,
        activeLock?.untilWallMilliseconds ?? null,
        activeLock?.persistedElapsedMilliseconds ?? null,
        activeLock?.persistedWallMilliseconds ?? null,
        activeLock?.lockedAt ?? null,
        lockoutState.isReported ? 1 : 0,
      ],
    );
  },
};
