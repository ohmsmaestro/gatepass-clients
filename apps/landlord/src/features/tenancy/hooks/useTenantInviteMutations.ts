import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { afterTenantInviteChanged } from "../../../shared/api/invalidate";
import { analytics } from "../../../shared/analytics/analytics";
import { currentLandlordRole } from "../../../shared/analytics/analytics";

interface CreateTenantInviteInput {
  invite: Schema<"LandlordCreateTenantInviteRequest">;
  /** From `useSubmissionKey`: the same for every retry of the same form. */
  idempotencyKey: string;
}

/**
 * `POST /landlord/tenant-invites` with `Idempotency-Key`. Throws
 * `UNIT_OCCUPIED`, `INVITE_ALREADY_WAITING`, `CARETAKER_TERMS_FIXED`,
 * `IDEMPOTENCY_KEY_REUSED` and field errors. Never retried automatically;
 * a manual retry reuses the key, so no second invite is created.
 */
export function useCreateTenantInvite() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({ invite, idempotencyKey }: CreateTenantInviteInput) => {
      const { data: createdInvite } = await apiClient.POST(
        "/landlord/tenant-invites",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              "Idempotency-Key": idempotencyKey,
            },
          },
          body: invite,
        },
      );
      if (!createdInvite) {
        throw new Error("The invite answer was empty.");
      }
      return createdInvite;
    },
    onSuccess(_createdInvite, { invite }) {
      analytics.track("lnd_tenant_invite_sent", {
        plan: invite.paymentPlan ?? "FULL",
        has_agreement: invite.agreementFileId !== undefined,
        share_rules: invite.shareEstateRules === true,
        already_paid: invite.alreadyPaidCurrentPeriod === true,
        by_role: currentLandlordRole(),
      });
      if (landlordProfileId !== null) {
        void afterTenantInviteChanged(queryClient, landlordProfileId);
      }
    },
  });
}

/** `POST /landlord/tenant-invites/{id}/resend`. Throws `INVITE_NOT_RESENDABLE`. */
export function useResendTenantInvite() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async (inviteId: string) => {
      const { data: invite } = await apiClient.POST(
        "/landlord/tenant-invites/{id}/resend",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: inviteId },
          },
        },
      );
      if (!invite) {
        throw new Error("The invite answer was empty.");
      }
      return invite;
    },
    onSuccess() {
      analytics.track("lnd_tenant_invite_resent");
      if (landlordProfileId !== null) {
        void afterTenantInviteChanged(queryClient, landlordProfileId);
      }
    },
  });
}

/** `POST /landlord/tenant-invites/{id}/cancel`. Throws `INVALID_STATE_TRANSITION`. */
export function useCancelTenantInvite() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async (inviteId: string) => {
      const { data: invite } = await apiClient.POST(
        "/landlord/tenant-invites/{id}/cancel",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: inviteId },
          },
        },
      );
      if (!invite) {
        throw new Error("The invite answer was empty.");
      }
      return invite;
    },
    onSuccess() {
      analytics.track("lnd_tenant_invite_cancelled");
      if (landlordProfileId !== null) {
        void afterTenantInviteChanged(queryClient, landlordProfileId);
      }
    },
  });
}
