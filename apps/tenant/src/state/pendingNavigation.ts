import { create } from "zustand";

interface PendingNavigationState {
  /**
   * Set by "Make a real pass" on the first-run coach: the main app opens
   * the New pass sheet as soon as it is mounted.
   */
  shouldOpenNewPass: boolean;
  requestNewPass: () => void;
  /** Reads the flag and clears it. */
  takeNewPassRequest: () => boolean;
}

/** Navigation that has to wait for a navigator that is not mounted yet. */
export const usePendingNavigationStore = create<PendingNavigationState>()(
  (setState, getState) => ({
    shouldOpenNewPass: false,
    requestNewPass() {
      setState({ shouldOpenNewPass: true });
    },
    takeNewPassRequest() {
      const wasRequested = getState().shouldOpenNewPass;
      if (wasRequested) {
        setState({ shouldOpenNewPass: false });
      }
      return wasRequested;
    },
  }),
);
