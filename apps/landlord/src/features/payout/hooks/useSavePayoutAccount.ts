import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { afterPayoutAccountSaved } from "../../../shared/api/invalidate";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

interface SavePayoutAccountInput {
  account: Schema<"LandlordSetPayoutAccountRequest">;
  /** From `requireStepUp("PAYOUT_ACCOUNT")`, when the platform asked for step-up. */
  stepUpToken?: string;
}

/**
 * `PUT /landlord/payout-account`. The first set-up needs no step-up;
 * replacing an account answers `STEP_UP_REQUIRED` until the request carries
 * `X-Step-Up-Token`. Also throws `KYC_REQUIRED` and `ACCOUNT_NAME_MISMATCH`.
 * Never retried automatically.
 */
export function useSavePayoutAccount() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({ account, stepUpToken }: SavePayoutAccountInput) => {
      const { data: saveResult } = await apiClient.PUT(
        "/landlord/payout-account",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              ...(stepUpToken ? { "X-Step-Up-Token": stepUpToken } : {}),
            },
          },
          body: account,
        },
      );
      if (!saveResult) {
        throw new Error("The payout account answer was empty.");
      }
      return saveResult;
    },
    onSuccess() {
      if (landlordProfileId !== null) {
        void afterPayoutAccountSaved(queryClient, landlordProfileId);
      }
    },
  });
}
