import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  afterDisputeChanged,
  afterOffAppAnswered,
} from "../../../data/invalidate";
import { analytics } from "../../../lib/analytics";
import { queryKeys, staleTimes } from "../../../data/keys";
import { toAppError } from "../../../lib/errors";
import {
  type CreateDisputeRequest,
  type Dispute,
  type RejectOffAppPaymentRequest,
  createDispute,
  fetchDispute,
  findDisputeForSubject,
  rejectOffAppPayment,
  withdrawDispute,
} from "../api/disputesApi";

/** One case (43): `GET /tenant/disputes/{id}`. */
export function useDispute(disputeId: string | undefined) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.dispute(activeTenancyId ?? "", disputeId ?? ""),
    enabled: activeTenancyId !== null && disputeId !== undefined,
    staleTime: staleTimes.dispute,
    queryFn: () => fetchDispute(apiClient, disputeId ?? ""),
  });
}

/** Where "Send report" ended: a new case, or the case that was already open. */
export interface ReportOutcome {
  disputeId: string;
  /** False when the payment already had an open case. */
  isNew: boolean;
}

/**
 * "Send report" on a payment: `POST /tenant/disputes`. A payment that
 * already has an open case (`DISPUTE_ALREADY_OPEN`) answers that case
 * instead: its id is read from the error details (`disputeId`), or else
 * from the case list by the payment id. Other refusals are thrown as `AppError`.
 */
export function useReportPayment() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      request,
      idempotencyKey,
    }: {
      request: CreateDisputeRequest;
      idempotencyKey: string;
    }): Promise<ReportOutcome> => {
      try {
        const disputeCreated = await createDispute(
          apiClient,
          request,
          idempotencyKey,
        );
        analytics.track("dispute_submitted", {
          reason: request.reason,
          has_evidence: request.evidenceFileIds.length > 0,
          subject: request.subjectType === "PAYMENT" ? "payment" : "off_app",
        });
        return { disputeId: disputeCreated.id, isNew: true };
      } catch (thrownValue) {
        const appError = toAppError(thrownValue);
        if (appError.code !== "DISPUTE_ALREADY_OPEN") {
          throw appError;
        }
        const openDisputeId =
          appError.textDetail("disputeId") ??
          (await findDisputeForSubject(apiClient, request.subjectId))?.id;
        if (openDisputeId === undefined) {
          throw appError;
        }
        return { disputeId: openDisputeId, isNew: false };
      }
    },
    onSuccess() {
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        void afterDisputeChanged(queryClient, tenancyId);
      }
    },
  });
}

/**
 * "Send report" on a payment the landlord recorded:
 * `POST /tenant/off-app-payments/{id}/reject`. The answer carries the case
 * the platform opened. Throws `OFFAPP_ALREADY_ANSWERED` as `AppError`.
 */
export function useRejectOffAppPayment() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      offAppPaymentId,
      request,
    }: {
      offAppPaymentId: string;
      request: RejectOffAppPaymentRequest;
    }) => rejectOffAppPayment(apiClient, offAppPaymentId, request),
    onSuccess(_answer, { request }) {
      analytics.track("offapp_payment_answered", { answer: "rejected" });
      analytics.track("dispute_submitted", {
        reason: request.reason,
        has_evidence: (request.evidenceFileIds?.length ?? 0) > 0,
        subject: "off_app",
      });
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        void afterOffAppAnswered(queryClient, tenancyId);
        void afterDisputeChanged(queryClient, tenancyId);
      }
    },
  });
}

/** "Withdraw report": `POST /tenant/disputes/{id}/withdraw`; the answer replaces the cached case. */
export function useWithdrawDispute() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (disputeId: string) => withdrawDispute(apiClient, disputeId),
    onSuccess(dispute) {
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId === null) {
        return;
      }
      queryClient.setQueryData<Dispute>(
        queryKeys.dispute(tenancyId, dispute.id),
        dispute,
      );
      void afterDisputeChanged(queryClient, tenancyId);
    },
  });
}
