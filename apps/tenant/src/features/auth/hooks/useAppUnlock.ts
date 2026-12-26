import { useApiClient } from "@gatepass/mobile-shell";
import {
  type AppUnlockResult,
  unlockWithPin,
} from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { useConnectivityStore } from "../../../lib/connectivity";

/**
 * Checks the app PIN: the platform when online, the verifier on the phone
 * when offline. The lock opens by itself when the PIN is accepted.
 */
export function useAppUnlock() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (pin: string): Promise<AppUnlockResult> => {
      const unlockResult = await unlockWithPin({ apiClient, pin });
      const offline = !useConnectivityStore.getState().isOnline;
      if (unlockResult.outcome === "accepted") {
        analytics.track("app_unlocked", { method: "pin", offline });
      } else if (
        unlockResult.outcome === "rejected" ||
        unlockResult.outcome === "lockedOut"
      ) {
        analytics.track("unlock_failed", { method: "pin", offline });
      }
      return unlockResult;
    },
  });
}
