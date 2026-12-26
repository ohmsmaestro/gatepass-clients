import { useApiClient } from "@gatepass/mobile-shell";
import { storeLocalPinVerifier } from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";

/** What proves the user may replace the PIN: the PIN they have, or the password. */
export type PinChangeProof =
  | { kind: "currentPin"; currentPin: string }
  | { kind: "password"; password: string };

/**
 * Checks the current PIN before a new one is asked for:
 * `POST /auth/pin/verify` with purpose `UNLOCK`. Throws `PIN_INVALID`
 * (`triesLeft`) and `PIN_LOCKED` as `AppError`.
 */
export function useVerifyCurrentPin() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (currentPin: string) => {
      await apiClient.POST("/auth/pin/verify", {
        body: { pin: currentPin, purpose: "UNLOCK" },
      });
    },
  });
}

/**
 * Replaces the app PIN: `PUT /auth/pin` with the new PIN and the current
 * PIN or the password, then replaces the verifier kept on the phone for
 * offline unlock. Throws `PIN_WEAK`, `PIN_INVALID`, `PIN_LOCKED` and
 * `AUTH_INVALID_CREDENTIALS` as `AppError`.
 */
export function useChangePin() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async ({
      newPin,
      proof,
    }: {
      newPin: string;
      proof: PinChangeProof;
    }) => {
      await apiClient.PUT("/auth/pin", {
        body:
          proof.kind === "currentPin"
            ? { pin: newPin, currentPin: proof.currentPin }
            : { pin: newPin, password: proof.password },
      });
      await storeLocalPinVerifier(newPin);
      analytics.track("pin_changed");
    },
  });
}
