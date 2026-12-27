import { create } from "zustand";

interface ClosureNoticeState {
  /**
   * What the sign-in screen says after an account was set to close on this
   * phone: "Your account will close on 2 Jan 2027…". `null` otherwise.
   */
  message: string | null;
  show: (message: string) => void;
  clear: () => void;
}

/**
 * Closing an account signs the phone out. The sign-in screen that follows
 * says so: without it the screen looked like a fault, a sign-out nobody
 * asked for. Kept in memory only; a restart starts without it.
 */
export const useClosureNoticeStore = create<ClosureNoticeState>()(
  (setState) => ({
    message: null,
    show(message) {
      setState({ message });
    },
    clear() {
      setState({ message: null });
    },
  }),
);
