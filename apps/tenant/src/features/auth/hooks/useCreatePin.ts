import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { createAppPin } from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { ensureDevicePassKey, prepareDevicePassKey } from "../../passes/shared";

/**
 * `PUT /auth/pin` for the account's first PIN; throws `PIN_WEAK` as
 * `AppError`. Once the PIN is set the phone's pass-signing key is made
 * (TEN-133) and, when the account already has a home, registered with
 * `PUT /auth/devices/current/pass-key`. The key never fails the PIN: an
 * account without a home yet, or a failed request, is picked up when the
 * signed-in app starts (`useDevicePassKeyRegistration`).
 */
export function useCreatePin() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (pin: string) => {
      const answer = await createAppPin({ apiClient, pin });
      analytics.track("signup_step_completed", { step: "pin" });
      try {
        await prepareDevicePassKey();
        if (useSessionStore.getState().activeTenancyId !== null) {
          await ensureDevicePassKey(apiClient);
        }
      } catch {
        // Registered later, at app start.
      }
      return answer;
    },
  });
}
