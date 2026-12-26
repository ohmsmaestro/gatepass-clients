import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import {
  afterProposalChanged,
  afterReminderSent,
  afterTenancyEndChanged,
} from "../../../shared/api/invalidate";
import { analytics } from "../../../shared/analytics/analytics";

interface CreateProposalInput {
  tenancyId: string;
  proposal: Schema<"LandlordCreateProposalRequest">;
}

/**
 * `POST /landlord/tenancies/{id}/proposals`: new terms for the tenant to
 * answer. Throws `PROPOSAL_ALREADY_OPEN` and field errors.
 */
export function useCreateProposal() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({ tenancyId, proposal }: CreateProposalInput) => {
      const { data: createdProposal } = await apiClient.POST(
        "/landlord/tenancies/{id}/proposals",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: tenancyId },
          },
          body: proposal,
        },
      );
      if (!createdProposal) {
        throw new Error("The proposal answer was empty.");
      }
      return createdProposal;
    },
    onSuccess(_createdProposal, { tenancyId }) {
      if (landlordProfileId !== null) {
        void afterProposalChanged(queryClient, landlordProfileId, tenancyId);
      }
    },
  });
}

interface AnswerProposalInput {
  tenancyId: string;
  proposalId: string;
  /** Accept or decline the tenant's counter-proposal, or withdraw one's own. */
  answer: "accept" | "decline" | "withdraw";
}

/**
 * `POST /landlord/tenancies/{id}/proposals/{pid}/accept|decline|withdraw`.
 * Throws `PROPOSAL_NOT_OPEN` when it was answered or expired meanwhile.
 */
export function useAnswerProposal() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({
      tenancyId,
      proposalId,
      answer,
    }: AnswerProposalInput) => {
      const requestOptions = {
        params: {
          header: requireLandlordProfileHeader(landlordProfileId),
          path: { id: tenancyId, pid: proposalId },
        },
      };
      const { data: proposal } =
        answer === "accept"
          ? await apiClient.POST(
              "/landlord/tenancies/{id}/proposals/{pid}/accept",
              requestOptions,
            )
          : answer === "decline"
            ? await apiClient.POST(
                "/landlord/tenancies/{id}/proposals/{pid}/decline",
                requestOptions,
              )
            : await apiClient.POST(
                "/landlord/tenancies/{id}/proposals/{pid}/withdraw",
                requestOptions,
              );
      if (!proposal) {
        throw new Error("The proposal answer was empty.");
      }
      return proposal;
    },
    onSuccess(_proposal, { answer }) {
      // The landlord's answer to a counter-proposal, or its own withdrawal.
      analytics.track("lnd_terms_counter_answered", { answer });
    },
    onSettled(_proposal, _error, { tenancyId }) {
      // Also after a failure: `PROPOSAL_NOT_OPEN` means the card is out of date.
      if (landlordProfileId !== null) {
        void afterProposalChanged(queryClient, landlordProfileId, tenancyId);
      }
    },
  });
}

interface EndTenancyInput {
  tenancyId: string;
  ending: Schema<"LandlordEndTenancyRequest">;
}

/**
 * `POST /landlord/tenancies/{id}/end`: serves notice and schedules the
 * move-out. Answers the tenancy and the deposit refund. Throws
 * `DEDUCTIONS_EXCEED_DEPOSIT`, `INVALID_STATE_TRANSITION` and field errors.
 */
export function useEndTenancy() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({ tenancyId, ending }: EndTenancyInput) => {
      const { data: endResult } = await apiClient.POST(
        "/landlord/tenancies/{id}/end",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: tenancyId },
          },
          body: ending,
        },
      );
      if (!endResult) {
        throw new Error("The end of tenancy answer was empty.");
      }
      return endResult;
    },
    onSuccess(_endResult, { tenancyId, ending }) {
      analytics.track("lnd_tenancy_end_submitted", {
        reason: ending.reason,
        deductions_count: ending.deductions.length,
        stop_access: ending.stopAccessOnMoveOut === true,
        mark_vacant: ending.markVacantAfter === true,
      });
      if (landlordProfileId !== null) {
        void afterTenancyEndChanged(queryClient, landlordProfileId, tenancyId);
      }
    },
  });
}

/**
 * `DELETE /landlord/tenancies/{id}/end`: withdraws the notice, the tenancy
 * is active again. Throws `INVALID_STATE_TRANSITION` once the tenant has
 * moved out.
 */
export function useWithdrawTenancyEnd() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async (tenancyId: string) => {
      const { data: tenancy } = await apiClient.DELETE(
        "/landlord/tenancies/{id}/end",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: tenancyId },
          },
        },
      );
      if (!tenancy) {
        throw new Error("The tenancy answer was empty.");
      }
      return tenancy;
    },
    onSuccess(_tenancy, tenancyId) {
      analytics.track("lnd_tenancy_end_withdrawn");
      if (landlordProfileId !== null) {
        void afterTenancyEndChanged(queryClient, landlordProfileId, tenancyId);
      }
    },
  });
}

interface ReviseDeductionsInput {
  tenancyId: string;
  /** `version` of the tenancy the deductions were read from; sent as `If-Match`. */
  version: number;
  revision: Schema<"LandlordReviseDeductionsRequest">;
}

/**
 * `PATCH /landlord/tenancies/{id}/end` with `If-Match`: revises the
 * deductions while the tenant has not agreed, or disputes them; the tenant
 * is told and has to agree again. Throws `DEDUCTIONS_EXCEED_DEPOSIT`,
 * `DEDUCTIONS_ALREADY_AGREED` and `CONFLICT_STALE_VERSION`.
 */
export function useReviseDeductions() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({
      tenancyId,
      version,
      revision,
    }: ReviseDeductionsInput) => {
      const { data: endResult } = await apiClient.PATCH(
        "/landlord/tenancies/{id}/end",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              "If-Match": String(version),
            },
            path: { id: tenancyId },
          },
          body: revision,
        },
      );
      if (!endResult) {
        throw new Error("The revised deductions answer was empty.");
      }
      return endResult;
    },
    onSettled(_endResult, _error, { tenancyId }) {
      // Also after a failure: a refusal means the ending on screen is out of date.
      if (landlordProfileId !== null) {
        void afterTenancyEndChanged(queryClient, landlordProfileId, tenancyId);
      }
    },
  });
}

interface SendUnitReminderInput {
  unitId: string;
  /** From `useSubmissionKey`: the same for every retry of the same tap. */
  idempotencyKey: string;
}

/**
 * `POST /landlord/units/{id}/reminders` with `Idempotency-Key`: one rent
 * reminder now, with the standard message. Throws `REMINDER_PAUSED` and
 * `IDEMPOTENCY_KEY_REUSED`.
 */
export function useSendUnitReminder() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({ unitId, idempotencyKey }: SendUnitReminderInput) => {
      const { data: reminder } = await apiClient.POST(
        "/landlord/units/{id}/reminders",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              "Idempotency-Key": idempotencyKey,
            },
            path: { id: unitId },
          },
          body: {},
        },
      );
      if (!reminder) {
        throw new Error("The reminder answer was empty.");
      }
      return reminder;
    },
    onSuccess(_reminder, { unitId }) {
      analytics.track("lnd_manual_reminder_sent");
      if (landlordProfileId !== null) {
        void afterReminderSent(queryClient, landlordProfileId, unitId);
      }
    },
  });
}
