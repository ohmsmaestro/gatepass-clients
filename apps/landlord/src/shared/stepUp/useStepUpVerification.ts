import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { storeLocalPinVerifier } from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";

/** What a step-up token is for; the platform accepts it for that one call. */
export type StepUpPurpose = Extract<
  Schema<"AuthStepUpPurpose">,
  "PAYOUT_ACCOUNT" | "PASSWORD_CHANGE"
>;

interface VerifyPinInput {
  pin: string;
  purpose: StepUpPurpose;
}

/**
 * `POST /auth/pin/verify`: the step-up token for one sensitive call. The
 * token is single-use, lives five minutes and is never stored. Throws
 * `PIN_INVALID` (`triesLeft`) and `PIN_LOCKED`.
 */
export function useVerifyStepUpPin() {
  const apiClient = useApiClient();
  return useMutation({
    retry: false,
    mutationFn: async ({ pin, purpose }: VerifyPinInput) => {
      const { data: stepUp } = await apiClient.POST("/auth/pin/verify", {
        body: { pin, purpose },
      });
      if (!stepUp) {
        throw new Error("The PIN answer was empty.");
      }
      return stepUp.stepUpToken;
    },
  });
}

interface ResetPinInput {
  password: string;
  newPin: string;
  purpose: StepUpPurpose;
}

/**
 * The password way in when the PIN is locked: `PUT /auth/pin` with the
 * account password sets a new PIN, which is then verified for the token.
 * Throws `AUTH_INVALID_CREDENTIALS`, `PIN_WEAK` and `PIN_LOCKED` (when the
 * platform keeps the lock until it runs out).
 */
export function useStepUpWithPassword() {
  const apiClient = useApiClient();
  return useMutation({
    retry: false,
    mutationFn: async ({ password, newPin, purpose }: ResetPinInput) => {
      await apiClient.PUT("/auth/pin", { body: { pin: newPin, password } });
      // The lock screen checks the new PIN offline from now on.
      await storeLocalPinVerifier(newPin).catch(() => undefined);
      const { data: stepUp } = await apiClient.POST("/auth/pin/verify", {
        body: { pin: newPin, purpose },
      });
      if (!stepUp) {
        throw new Error("The PIN answer was empty.");
      }
      return stepUp.stepUpToken;
    },
  });
}
