import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";

/**
 * Step 1 of 05 · Reset password: `POST /auth/password/forgot`. The platform
 * answers the same whether or not the number has an account.
 */
export function useRequestPasswordReset() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (phone: string) => {
      const { data: challenge } = await apiClient.POST(
        "/auth/password/forgot",
        { body: { phone } },
      );
      if (!challenge) {
        throw new Error("The reset answer was empty.");
      }
      return challenge;
    },
  });
}

/**
 * Step 3: `POST /auth/password/reset` with the token from the verified code.
 * The platform answers `200 {changedAt, payoutHoldUntil?}` (it answered
 * `204` with no body before); 06 · Password reset shows neither, so the
 * body is returned for whoever wants it and `null` stands for a `204`.
 */
export function useSaveNewPassword() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (input: { resetToken: string; newPassword: string }) => {
      const { data: resetResult } = await apiClient.POST(
        "/auth/password/reset",
        { body: input },
      );
      analytics.track("password_reset_completed");
      return resetResult ?? null;
    },
  });
}
