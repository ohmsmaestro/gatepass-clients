import { create } from "zustand";

interface AppUpdateStore {
  /**
   * The platform answered `426 APP_UPDATE_REQUIRED`: this build is below
   * the minimum the estate's platform supports. Cleared by the next call
   * the platform accepts.
   */
  isUpdateRequired: boolean;
  /** The store link the refusal carried (`details[0].updateUrl`), if any. */
  updateUrl: string | null;
  setUpdateRequired: (updateUrl: string | null) => void;
  clear: () => void;
}

/**
 * Whether this gate phone runs a build the platform refuses. The gate is
 * never blocked by it (the phone keeps verifying from its own cache); 70
 * and 94 say that the phone needs an update.
 */
export const useAppUpdateStore = create<AppUpdateStore>()((setState) => ({
  isUpdateRequired: false,
  updateUrl: null,
  setUpdateRequired: (updateUrl) =>
    setState({ isUpdateRequired: true, updateUrl }),
  clear: () =>
    setState((current) =>
      current.isUpdateRequired
        ? { isUpdateRequired: false, updateUrl: null }
        : current,
    ),
}));
