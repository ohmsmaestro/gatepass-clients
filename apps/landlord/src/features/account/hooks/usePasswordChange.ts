import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { afterPayoutAccountSaved } from "../../../shared/api/invalidate";
import { useLandlordProfileId } from "../../../shared/api/landlordProfile";
import { analytics } from "../../../shared/analytics/analytics";

interface PasswordChangeInput {
  currentPassword: string;
  newPassword: string;
  /** From `requireStepUp("PASSWORD_CHANGE")`; spent by this one request. */
  stepUpToken: string;
}

/**
 * `POST /auth/password/change` with `X-Step-Up-Token`; the other phones are
 * always signed out. Throws `STEP_UP_REQUIRED`, `AUTH_INVALID_CREDENTIALS`,
 * `PASSWORD_POLICY` and `PASSWORD_REUSED`. Answers `payoutHoldUntil` when
 * the change started a payout hold, so everything that reads the payout
 * account is refetched. Never retried automatically.
 */
export function usePasswordChange() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({
      currentPassword,
      newPassword,
      stepUpToken,
    }: PasswordChangeInput) => {
      const { data: changeResult } = await apiClient.POST(
        "/auth/password/change",
        {
          params: { header: { "X-Step-Up-Token": stepUpToken } },
          body: { currentPassword, newPassword, signOutOtherDevices: true },
        },
      );
      return { payoutHoldUntil: changeResult?.payoutHoldUntil };
    },
    onSuccess() {
      analytics.track("lnd_password_changed");
      if (landlordProfileId !== null) {
        void afterPayoutAccountSaved(queryClient, landlordProfileId);
      }
    },
  });
}
