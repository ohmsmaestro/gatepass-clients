import { useApiClient } from "@gatepass/mobile-shell";
import {
  type AppUnlockResult,
  unlockWithPin,
} from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";

/**
 * Checks the app PIN: the platform when online, the verifier on the phone
 * when offline. The lock opens by itself when the PIN is accepted.
 */
export function useAppUnlock() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: (pin: string): Promise<AppUnlockResult> =>
      unlockWithPin({ apiClient, pin }),
  });
}
