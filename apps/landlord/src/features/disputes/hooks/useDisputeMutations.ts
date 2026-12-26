import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { afterDisputeAnswered } from "../../../shared/api/invalidate";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { analytics } from "../../../shared/analytics/analytics";

interface RespondToDisputeInput {
  disputeId: string;
  response: Schema<"LandlordDisputeResponseRequest">;
}

/**
 * `POST /landlord/disputes/{id}/respond`: corrects the record (the dispute
 * is resolved) or disagrees (it goes to Gatepass support). Answers the
 * dispute as it now stands, which 132 renders. Throws
 * `DISPUTE_NOT_AWAITING_YOU` when it was answered, withdrawn or escalated
 * meanwhile, and field errors. The operation takes no `Idempotency-Key`.
 */
export function useRespondToDispute() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({ disputeId, response }: RespondToDisputeInput) => {
      const { data: answeredDispute } = await apiClient.POST(
        "/landlord/disputes/{id}/respond",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: disputeId },
          },
          body: response,
        },
      );
      if (!answeredDispute) {
        throw new Error("The dispute answer was empty.");
      }
      return answeredDispute;
    },
    onSuccess(answeredDispute, { disputeId, response }) {
      analytics.track("lnd_dispute_responded", {
        response: response.response,
        has_evidence: response.evidenceFileIds.length > 0,
      });
      if (landlordProfileId !== null) {
        // Kept for the read-only state of 131: the detail has no response.
        queryClient.setQueryData(
          queryKeys.disputeAnswer(landlordProfileId, disputeId),
          answeredDispute,
        );
      }
    },
    onSettled(_answeredDispute, _error, { disputeId }) {
      // Also after a failure: `DISPUTE_NOT_AWAITING_YOU` means the screen is out of date.
      if (landlordProfileId !== null) {
        void afterDisputeAnswered(queryClient, landlordProfileId, disputeId);
      }
    },
  });
}
