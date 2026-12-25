import { create } from "zustand";
import type { StoredGuardSession } from "../data/repositories/sessionRepository";

interface GuardSessionStore {
  /** The guard on the phone; `null` at the guard picker. */
  session: StoredGuardSession | null;
  setSession: (session: StoredGuardSession | null) => void;
}

/** A cache of the `guard_session` row; use-cases write the database first. */
export const useGuardSessionStore = create<GuardSessionStore>()((setState) => ({
  session: null,
  setSession: (session) => setState({ session }),
}));
