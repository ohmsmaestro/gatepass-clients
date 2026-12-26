import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { afterCaretakerChanged } from "../../../shared/api/invalidate";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { analytics } from "../../../shared/analytics/analytics";

/** `GET /landlord/caretakers`: every caretaker with properties and permissions (138). */
export function useCaretakers() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.caretakers(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    queryFn: async () => {
      const { data: caretakers } = await apiClient.GET("/landlord/caretakers", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      return caretakers ?? [];
    },
  });
}

/** Refreshes the list, the account sub-line and the property cards. */
function useAfterCaretakerChanged(): () => void {
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return () => {
    if (landlordProfileId !== null) {
      void afterCaretakerChanged(queryClient, landlordProfileId);
    }
  };
}

/**
 * `POST /landlord/caretakers`. The operation takes no `Idempotency-Key`; a
 * second send of the same phone is refused with `PHONE_ALREADY_MEMBER`.
 * Throws also `CARETAKER_IS_TENANT_OF_UNIT` and field errors.
 */
export function useInviteCaretaker() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const refreshAfterChange = useAfterCaretakerChanged();
  return useMutation({
    retry: false,
    mutationFn: async (caretaker: Schema<"LandlordCreateCaretakerRequest">) => {
      const { data: invitedCaretaker } = await apiClient.POST(
        "/landlord/caretakers",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
          body: caretaker,
        },
      );
      if (!invitedCaretaker) {
        throw new Error("The caretaker answer was empty.");
      }
      return invitedCaretaker;
    },
    onSuccess(_createdCaretaker, caretaker) {
      analytics.track("lnd_caretaker_invited", {
        permissions: [...caretaker.permissions].sort().join(","),
        properties: caretaker.propertyIds.length,
      });
      refreshAfterChange();
    },
  });
}

interface UpdateCaretakerInput {
  caretakerId: string;
  /** `version` of the caretaker the sheet was filled from; sent as `If-Match`. */
  version: number;
  changes: Schema<"LandlordUpdateCaretakerRequest">;
}

/**
 * `PATCH /landlord/caretakers/{id}` with `If-Match`. Throws
 * `CONFLICT_STALE_VERSION`, `CARETAKER_IS_TENANT_OF_UNIT` and field errors.
 */
export function useUpdateCaretaker() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const refreshAfterChange = useAfterCaretakerChanged();
  return useMutation({
    retry: false,
    mutationFn: async ({
      caretakerId,
      version,
      changes,
    }: UpdateCaretakerInput) => {
      const { data: caretaker } = await apiClient.PATCH(
        "/landlord/caretakers/{id}",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              "If-Match": String(version),
            },
            path: { id: caretakerId },
          },
          body: changes,
        },
      );
      if (!caretaker) {
        throw new Error("The caretaker answer was empty.");
      }
      return caretaker;
    },
    onSuccess() {
      analytics.track("lnd_caretaker_updated");
      refreshAfterChange();
    },
  });
}

/**
 * `DELETE /landlord/caretakers/{id}`: removes a caretaker, or cancels the
 * invite of one who has not accepted yet. Access ends at once.
 */
export function useRemoveCaretaker() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const refreshAfterChange = useAfterCaretakerChanged();
  return useMutation({
    retry: false,
    mutationFn: async (caretakerId: string) => {
      await apiClient.DELETE("/landlord/caretakers/{id}", {
        params: {
          header: requireLandlordProfileHeader(landlordProfileId),
          path: { id: caretakerId },
        },
      });
    },
    onSuccess() {
      analytics.track("lnd_caretaker_removed");
      refreshAfterChange();
    },
  });
}

/**
 * `POST /landlord/caretakers/{id}/resend`: a pending invite again, with a
 * new code and expiry. Throws `INVITE_NOT_RESENDABLE`.
 */
export function useResendCaretakerInvite() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const refreshAfterChange = useAfterCaretakerChanged();
  return useMutation({
    retry: false,
    mutationFn: async (caretakerId: string) => {
      const { data: invitedCaretaker } = await apiClient.POST(
        "/landlord/caretakers/{id}/resend",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: caretakerId },
          },
        },
      );
      if (!invitedCaretaker) {
        throw new Error("The caretaker answer was empty.");
      }
      return invitedCaretaker;
    },
    onSuccess: refreshAfterChange,
  });
}
