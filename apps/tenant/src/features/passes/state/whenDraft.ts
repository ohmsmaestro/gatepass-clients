import { create } from "zustand";
import type { PassWindow } from "../model/passWindow";

/** What the "When" sheet edits for a pass that is not created yet. */
export interface WhenDraft {
  type: "GUEST" | "DELIVERY";
  window: PassWindow;
  deliveryWindowMinutes: number;
}

interface WhenDraftState {
  /** Set by the New pass sheet (19) before it opens the "When" sheet. */
  draft: WhenDraft | null;
  /** Set by "Set time"; taken by the New pass sheet when it is back in front. */
  result: WhenDraft | null;
  openWith: (draft: WhenDraft) => void;
  finishWith: (result: WhenDraft) => void;
  clear: () => void;
}

/**
 * Hands the time of a pass being made from the New pass sheet to the
 * "When" sheet and back. Both are routes, and dates do not belong in
 * route parameters. In memory only.
 */
export const useWhenDraftStore = create<WhenDraftState>()((setState) => ({
  draft: null,
  result: null,
  openWith(draft) {
    setState({ draft, result: null });
  },
  finishWith(result) {
    setState({ draft: null, result });
  },
  clear() {
    setState({ draft: null, result: null });
  },
}));
