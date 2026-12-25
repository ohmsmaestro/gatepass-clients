import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { afterTenantInviteChanged } from "../../../shared/api/invalidate";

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
    onSuccess() {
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
      if (landlordProfileId !== null) {
        void afterTenantInviteChanged(queryClient, landlordProfileId);
      }
    },
  });
}
