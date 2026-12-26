import { useConnectivityStore } from "@gatepass/mobile-shell/native";
import { create } from "zustand";

interface ReconnectSyncState {
  /**
   * True from the moment the phone goes offline until the reconnect
   * sequence has run (app/useReconnectSync.ts). While it is true, the
   * hooks that would act by themselves on reconnect (the offline pass
   * upload, the device pass key) hold back, so the steps run once and in
   * the order of SYSTEM_DESIGN section 8.
   */
  isPending: boolean;
}

export const useReconnectSyncStore = create<ReconnectSyncState>()(() => ({
  isPending: false,
}));

/** Whether the reconnect sequence still has to run, or is running. */
export function useIsReconnectSyncPending(): boolean {
  return useReconnectSyncStore((reconnectSync) => reconnectSync.isPending);
}

export function finishReconnectSync(): void {
  useReconnectSyncStore.setState({ isPending: false });
}

// Going offline arms the sequence, before any hook sees the reconnect.
useConnectivityStore.subscribe((connectivity, previousConnectivity) => {
  if (!connectivity.isOnline && previousConnectivity.isOnline) {
    useReconnectSyncStore.setState({ isPending: true });
  }
});
