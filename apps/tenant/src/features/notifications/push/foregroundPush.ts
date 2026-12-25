import { create } from "zustand";

/** A push that arrived while the app was open, shown as the in-app banner. */
export interface ForegroundPush {
  /** Changes with every push, so the same words can be shown twice. */
  sequence: number;
  title: string;
  body?: string;
  /** What a tap opens. */
  link: string;
  tenancyId?: string;
}

interface ForegroundPushState {
  banner: ForegroundPush | null;
  show: (push: Omit<ForegroundPush, "sequence">) => void;
  dismiss: () => void;
}

/** The one in-app banner; a newer push replaces the one showing. */
export const useForegroundPushStore = create<ForegroundPushState>()(
  (setState) => ({
    banner: null,
    show(push) {
      setState((currentState) => ({
        banner: { ...push, sequence: (currentState.banner?.sequence ?? 0) + 1 },
      }));
    },
    dismiss() {
      setState({ banner: null });
    },
  }),
);
