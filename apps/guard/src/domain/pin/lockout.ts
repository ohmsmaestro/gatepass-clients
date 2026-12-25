/**
 * PIN lock maths (SYSTEM_DESIGN section 5). Pure: the clock is a parameter.
 *
 * Three tries per phone, not per guard. The lock lasts `60 s × 2^level`,
 * capped at 15 minutes; the level rises with each lock and resets on a
 * correct PIN. The deadline is kept twice, on the monotonic clock and on the
 * wall clock, with the clocks as they were when it was last persisted, so
 * that changing the phone's time can lengthen a lock but never shorten it.
 */
export const MAXIMUM_PIN_TRIES = 3;
const BASE_LOCK_SECONDS = 60;
const MAXIMUM_LOCK_SECONDS = 900;
const MILLISECONDS_PER_SECOND = 1000;

export interface LockoutClock {
  wallMilliseconds: number;
  /** Monotonic; restarts when the phone reboots. */
  elapsedMilliseconds: number;
}

export interface ActiveLock {
  durationSeconds: number;
  untilElapsedMilliseconds: number;
  untilWallMilliseconds: number;
  /** The clock when the lock was last looked at, to notice a reboot or a clock moved back. */
  persistedElapsedMilliseconds: number;
  persistedWallMilliseconds: number;
  /** ISO-8601 wall time the lock began, for the report to the platform. */
  lockedAt: string;
}

export interface LockoutState {
  failedAttempts: number;
  lockLevel: number;
  lock: ActiveLock | null;
  /** False until the platform has been told about the latest lock. */
  isReported: boolean;
}

export const OPEN_LOCKOUT: LockoutState = {
  failedAttempts: 0,
  lockLevel: 0,
  lock: null,
  isReported: true,
};

export function lockDurationSeconds(lockLevel: number): number {
  return Math.min(BASE_LOCK_SECONDS * 2 ** lockLevel, MAXIMUM_LOCK_SECONDS);
}

export function triesLeft(lockoutState: LockoutState): number {
  return Math.max(0, MAXIMUM_PIN_TRIES - lockoutState.failedAttempts);
}

function buildLock(durationSeconds: number, clock: LockoutClock): ActiveLock {
  const durationMilliseconds = durationSeconds * MILLISECONDS_PER_SECOND;
  return {
    durationSeconds,
    untilElapsedMilliseconds: clock.elapsedMilliseconds + durationMilliseconds,
    untilWallMilliseconds: clock.wallMilliseconds + durationMilliseconds,
    persistedElapsedMilliseconds: clock.elapsedMilliseconds,
    persistedWallMilliseconds: clock.wallMilliseconds,
    lockedAt: new Date(clock.wallMilliseconds).toISOString(),
  };
}

function startLock(
  lockoutState: LockoutState,
  clock: LockoutClock,
  durationSeconds: number,
  isReported: boolean,
): LockoutState {
  return {
    failedAttempts: 0,
    lockLevel: lockoutState.lockLevel + 1,
    lock: buildLock(durationSeconds, clock),
    isReported,
  };
}

/** A wrong PIN judged on the phone. The third one locks the phone. */
export function registerFailedAttempt(
  lockoutState: LockoutState,
  clock: LockoutClock,
): LockoutState {
  const failedAttempts = lockoutState.failedAttempts + 1;
  if (failedAttempts >= MAXIMUM_PIN_TRIES) {
    return startLock(
      lockoutState,
      clock,
      lockDurationSeconds(lockoutState.lockLevel),
      false,
    );
  }
  return { ...lockoutState, failedAttempts };
}

/** `GUARD_PIN_INVALID` from the platform: its count of tries wins. */
export function adoptServerTriesLeft(
  lockoutState: LockoutState,
  serverTriesLeft: number,
  clock: LockoutClock,
): LockoutState {
  if (serverTriesLeft <= 0) {
    return startLock(
      lockoutState,
      clock,
      lockDurationSeconds(lockoutState.lockLevel),
      true,
    );
  }
  return {
    ...lockoutState,
    failedAttempts: Math.max(0, MAXIMUM_PIN_TRIES - serverTriesLeft),
  };
}

/** `DEVICE_LOCKED` from the platform: the lock runs to the platform's deadline. */
export function adoptServerLock(
  lockoutState: LockoutState,
  untilWallMilliseconds: number,
  clock: LockoutClock,
): LockoutState {
  const remainingSeconds = Math.ceil(
    (untilWallMilliseconds - clock.wallMilliseconds) / MILLISECONDS_PER_SECOND,
  );
  const durationSeconds = Math.min(
    Math.max(remainingSeconds, 1),
    MAXIMUM_LOCK_SECONDS,
  );
  return startLock(lockoutState, clock, durationSeconds, true);
}

/** A correct PIN clears the tries and the lock level. */
export function registerCorrectPin(lockoutState: LockoutState): LockoutState {
  return { ...OPEN_LOCKOUT, isReported: lockoutState.isReported };
}

export interface ResolvedLockout {
  lockoutState: LockoutState;
  /** Zero when the phone is not locked. */
  remainingMilliseconds: number;
}

/**
 * Works out how much of a lock is left now, and the state to persist.
 *
 * Same run of the monotonic clock: the monotonic deadline decides, so a
 * changed wall clock does nothing. After a restart or a reboot the
 * monotonic clock has started again and only the wall clock could say how
 * long the phone was off — and the wall clock can be set forward by hand.
 * So the time the app was not running is not counted: the lock resumes
 * with what was left when it was last persisted, and starts again in full
 * when the wall clock has moved back since then. Tampering can lengthen a
 * lock, never shorten it (GRD-135); the cost is bounded by the lock itself,
 * 15 minutes at most.
 */
export function resolveLockout(
  lockoutState: LockoutState,
  clock: LockoutClock,
): ResolvedLockout {
  const activeLock = lockoutState.lock;
  if (activeLock === null) {
    return { lockoutState, remainingMilliseconds: 0 };
  }

  const fullLockMilliseconds =
    activeLock.durationSeconds * MILLISECONDS_PER_SECOND;
  const isSameRun =
    clock.elapsedMilliseconds >= activeLock.persistedElapsedMilliseconds;
  let remainingMilliseconds: number;
  if (isSameRun) {
    remainingMilliseconds =
      activeLock.untilElapsedMilliseconds - clock.elapsedMilliseconds;
  } else if (clock.wallMilliseconds < activeLock.persistedWallMilliseconds) {
    remainingMilliseconds = fullLockMilliseconds;
  } else {
    remainingMilliseconds = Math.min(
      activeLock.untilElapsedMilliseconds -
        activeLock.persistedElapsedMilliseconds,
      fullLockMilliseconds,
    );
  }

  if (remainingMilliseconds <= 0) {
    return {
      lockoutState: { ...lockoutState, failedAttempts: 0, lock: null },
      remainingMilliseconds: 0,
    };
  }
  return {
    lockoutState: {
      ...lockoutState,
      lock: {
        ...activeLock,
        untilElapsedMilliseconds:
          clock.elapsedMilliseconds + remainingMilliseconds,
        untilWallMilliseconds: clock.wallMilliseconds + remainingMilliseconds,
        persistedElapsedMilliseconds: clock.elapsedMilliseconds,
        persistedWallMilliseconds: clock.wallMilliseconds,
      },
    },
    remainingMilliseconds,
  };
}
