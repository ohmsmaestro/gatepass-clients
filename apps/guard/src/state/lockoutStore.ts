import { create } from "zustand";
import { MAXIMUM_PIN_TRIES } from "../domain/pin/lockout";

interface LockoutStore {
  triesLeft: number;
  /**
   * When the lock ends, as a time on this phone's wall clock, for the
   * countdown only. The deadline that counts is in the `lockout` row and is
   * checked again when the countdown reaches zero.
   */
  lockedUntilMilliseconds: number | null;
  /** Length of the running lock, for "locked for a minute" / "{n} minutes". */
  lockDurationSeconds: number | null;
  update: (changes: Partial<Omit<LockoutStore, "update">>) => void;
}

export const useLockoutStore = create<LockoutStore>()((setState) => ({
  triesLeft: MAXIMUM_PIN_TRIES,
  lockedUntilMilliseconds: null,
  lockDurationSeconds: null,
  update: (changes) => setState(changes),
}));
