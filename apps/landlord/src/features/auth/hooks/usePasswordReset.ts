import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation } from "@tanstack/react-query";
import { analytics } from "../../../shared/analytics/analytics";
import { readPasswordResetResult } from "../../../shared/api/pendingContractFields";

/**
 * Step 1 of 101 · Reset password: `POST /auth/password/forgot`. The platform
 * answers the same whether or not the number has an account.
 */
export function useRequestPasswordReset() {
  const apiClient = useApiClient();
  return useMutation({
    onSuccess() {
      analytics.track("lnd_password_reset_started");
    },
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
 * Step 3: `POST /auth/password/reset` with the token from the verified
 * code. Resolves with the two times of 102 where the answer carries them.
 */
export function useSaveNewPassword() {
  const apiClient = useApiClient();
  return useMutation({
    onSuccess() {
      analytics.track("lnd_password_reset_completed");
    },
    mutationFn: async (input: { resetToken: string; newPassword: string }) => {
      const { data: resetResult } = await apiClient.POST(
        "/auth/password/reset",
        { body: input },
      );
      // Adopt when contract field lands (LND-124): today the answer is
      // `204` with no body, and both times are `null`.
      return readPasswordResetResult(resetResult);
    },
  });
}
