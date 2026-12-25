import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

/**
 * `GET /landlord/tenancies/{id}`: terms, open proposal, ending and history
 * of one tenancy (118, 122, 124). Landlord, or a caretaker who sees the
 * ledger; pass `isEnabled: false` for anyone else.
 */
export function useTenancy(tenancyId: string | null, isEnabled = true) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.tenancy(landlordProfileId ?? "", tenancyId ?? ""),
    enabled: isEnabled && landlordProfileId !== null && tenancyId !== null,
    queryFn: async () => {
      const { data: tenancy } = await apiClient.GET(
        "/landlord/tenancies/{id}",
        {
          params: {
            header: requireLandlordProfileHeader(landlordProfileId),
            path: { id: tenancyId ?? "" },
          },
        },
      );
      if (!tenancy) {
        throw new Error("The tenancy answer was empty.");
      }
      return tenancy;
    },
  });
}

/**
 * `GET /landlord/tenant-invites`: every invite; the chips of 121 filter
 * and count on the phone.
 */
export function useTenantInvites() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.tenantInvites(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    queryFn: async () => {
      const { data: invites } = await apiClient.GET(
        "/landlord/tenant-invites",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
        },
      );
      return invites ?? [];
    },
  });
}
