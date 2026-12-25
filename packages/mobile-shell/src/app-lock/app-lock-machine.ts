/**
 * App-lock state machine.
 *
 * Pure and deterministic: time is an event parameter, so the machine can be
 * unit-tested without timers. The platform is the authority on the PIN
 * (`POST /auth/pin/verify`); the counter here covers only attempts checked
 * on the phone while it is offline. `AppLockGate` draws the overlay and
 * `app-lock-store` keeps the counter across restarts.
 */

export const APP_LOCK_SETTINGS = {
  /** Time in the background after which the app locks. */
  backgroundGraceMilliseconds: 60_000,
  /**
   * Wrong PINs checked on the phone before local unlock is refused. After
   * that only a password sign-in unlocks the app.
   */
  maximumPinAttempts: 5,
} as const;

export type AppLockStatus =
  /** No session, or the user has not created a PIN yet. */
  | "disabled"
  | "unlocked"
  | "locked"
  /**
   * Too many wrong PINs. Attempts are refused until `lockedOutUntil` when
   * the platform gave a time, or until a password sign-in when it is `null`.
   */
  | "lockedOut";

export interface AppLockState {
  status: AppLockStatus;
  backgroundedAt: number | null;
  failedPinAttempts: number;
  lockedOutUntil: number | null;
}

export type AppLockEvent =
  | { type: "sessionStarted"; hasPin: boolean }
  | { type: "pinCreated" }
  /** Cold start with a session; carries the attempt counter kept on disk. */
  | { type: "appLaunchedWithSession"; failedPinAttempts?: number }
  | { type: "appBackgrounded"; at: number }
  | { type: "appForegrounded"; at: number }
  | { type: "lockRequested" }
  | { type: "pinAccepted" }
  /** A wrong PIN checked on the phone (offline). */
  | { type: "pinRejected" }
  /** The platform answered `PIN_LOCKED`; `until` is its time, when given. */
  | { type: "pinLockedByServer"; until: number | null }
  | { type: "passwordAccepted" }
  | { type: "lockoutElapsed"; at: number }
  | { type: "sessionEnded" };

export const initialAppLockState: AppLockState = {
  status: "disabled",
  backgroundedAt: null,
  failedPinAttempts: 0,
  lockedOutUntil: null,
};

export function appLockReducer(
  state: AppLockState,
  event: AppLockEvent,
): AppLockState {
  switch (event.type) {
    case "sessionStarted":
      return {
        ...initialAppLockState,
        status: event.hasPin ? "unlocked" : "disabled",
      };

    case "pinCreated":
      return { ...initialAppLockState, status: "unlocked" };

    case "appLaunchedWithSession": {
      if (state.status !== "unlocked") {
        return state;
      }
      const failedPinAttempts = event.failedPinAttempts ?? 0;
      return failedPinAttempts >= APP_LOCK_SETTINGS.maximumPinAttempts
        ? { ...state, status: "lockedOut", failedPinAttempts }
        : { ...state, status: "locked", failedPinAttempts };
    }

    case "lockRequested":
      return state.status === "unlocked"
        ? { ...state, status: "locked" }
        : state;

    case "appBackgrounded":
      return state.status === "unlocked"
        ? { ...state, backgroundedAt: event.at }
        : state;

    case "appForegrounded": {
      if (state.status !== "unlocked" || state.backgroundedAt === null) {
        return state;
      }
      const backgroundMilliseconds = event.at - state.backgroundedAt;
      return backgroundMilliseconds >=
        APP_LOCK_SETTINGS.backgroundGraceMilliseconds
        ? { ...state, status: "locked", backgroundedAt: null }
        : { ...state, backgroundedAt: null };
    }

    case "pinAccepted":
    case "passwordAccepted":
      return state.status === "locked" ||
        (state.status === "lockedOut" && event.type === "passwordAccepted")
        ? { ...initialAppLockState, status: "unlocked" }
        : state;

    case "pinRejected": {
      if (state.status !== "locked") {
        return state;
      }
      const failedPinAttempts = state.failedPinAttempts + 1;
      return failedPinAttempts >= APP_LOCK_SETTINGS.maximumPinAttempts
        ? {
            ...state,
            status: "lockedOut",
            failedPinAttempts,
            lockedOutUntil: null,
          }
        : { ...state, failedPinAttempts };
    }

    case "pinLockedByServer":
      return state.status === "locked" || state.status === "lockedOut"
        ? { ...state, status: "lockedOut", lockedOutUntil: event.until }
        : state;

    case "lockoutElapsed":
      return state.status === "lockedOut" &&
        state.lockedOutUntil !== null &&
        event.at >= state.lockedOutUntil
        ? {
            ...state,
            status: "locked",
            failedPinAttempts: 0,
            lockedOutUntil: null,
          }
        : state;

    case "sessionEnded":
      return initialAppLockState;
  }
}

export function remainingPinAttempts(state: AppLockState): number {
  return Math.max(
    0,
    APP_LOCK_SETTINGS.maximumPinAttempts - state.failedPinAttempts,
  );
}
