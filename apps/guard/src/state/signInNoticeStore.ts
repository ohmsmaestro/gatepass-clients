import { create } from "zustand";

/** Why the phone is back at the guard picker without a handover. */
export type SignInNotice = "pinReset" | "guardRemoved" | "shiftClosed" | null;

interface SignInNoticeStore {
  notice: SignInNotice;
  setNotice: (notice: SignInNotice) => void;
}

/** A one-off note for 70 · Shift sign-in after a forced sign-out. */
export const useSignInNoticeStore = create<SignInNoticeStore>()((setState) => ({
  notice: null,
  setNotice: (notice) => setState({ notice }),
}));
