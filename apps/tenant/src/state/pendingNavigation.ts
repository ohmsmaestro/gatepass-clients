import { create } from "zustand";

/** A link that arrived before the app could open it. */
export interface HeldLink {
  /** `gatepass://passes/{id}`, `https://gatepass.ng/i/{code}`, … */
  link: string;
  /** The home the link is about, when the sender named it (push `data.tenancyId`). */
  tenancyId?: string;
}

interface PendingNavigationState {
  /**
   * Set by "Make a real pass" on the first-run coach: the main app opens
   * the New pass sheet as soon as it is mounted.
   */
  shouldOpenNewPass: boolean;
  requestNewPass: () => void;
  /** Reads the flag and clears it. */
  takeNewPassRequest: () => boolean;
  /**
   * The last link or notification tap received while the app was locked,
   * signed out or still starting. It is opened once the user is in
   * (SYSTEM_DESIGN 9.3); a newer link replaces an older one.
   */
  heldLink: HeldLink | null;
  holdLink: (heldLink: HeldLink) => void;
  /** Reads the held link and clears it. */
  takeHeldLink: () => HeldLink | null;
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
    heldLink: null,
    holdLink(heldLink) {
      setState({ heldLink });
    },
    takeHeldLink() {
      const heldLink = getState().heldLink;
      if (heldLink !== null) {
        setState({ heldLink: null });
      }
      return heldLink;
    },
  }),
);
