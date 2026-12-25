import { create } from "zustand";
import { secureStorage } from "../storage/secure-storage";
import {
  type AppLockEvent,
  type AppLockState,
  appLockReducer,
  initialAppLockState,
} from "./app-lock-machine";

interface AppLockStore extends AppLockState {
  send: (event: AppLockEvent) => void;
}

/**
 * Zustand holder for the app-lock machine. `AppLockGate` sends
 * `appBackgrounded` and `appForegrounded` from an `AppState` listener and
 * draws the lock overlay while `status` is `locked` or `lockedOut`.
 */
export const useAppLockStore = create<AppLockStore>()((setState) => ({
  ...initialAppLockState,
  send(event) {
    setState((currentState) => appLockReducer(currentState, event));
  },
}));

/** The offline attempt counter kept on disk, for the next cold start. */
export async function readStoredPinAttemptCount(): Promise<number> {
  const storedText = await secureStorage.read("pinAttemptCount");
  const storedCount = Number(storedText);
  return Number.isInteger(storedCount) && storedCount > 0 ? storedCount : 0;
}

// Keeps the counter on disk so restarting the app does not reset it.
useAppLockStore.subscribe((currentState, previousState) => {
  if (currentState.failedPinAttempts === previousState.failedPinAttempts) {
    return;
  }
  void (currentState.failedPinAttempts === 0
    ? secureStorage.remove("pinAttemptCount")
    : secureStorage.write(
        "pinAttemptCount",
        String(currentState.failedPinAttempts),
      ));
});
