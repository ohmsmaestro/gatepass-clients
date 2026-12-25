import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../data/keys";

/**
 * The terms of a tenancy invite, for "Suggest a change" (32 in invite
 * mode): `GET /tenant/tenancy-invites/{inviteId}`. Shares the cache entry
 * of 13 · Review your tenancy invite, so nothing is fetched twice.
 */
export function useInviteTerms(inviteId: string | undefined) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: queryKeys.tenancyInvite(inviteId ?? ""),
    enabled: inviteId !== undefined,
    queryFn: async () => {
      const { data: tenancyInvite } = await apiClient.GET(
        "/tenant/tenancy-invites/{inviteId}",
        { params: { path: { inviteId: inviteId ?? "" } } },
      );
      if (!tenancyInvite) {
        throw new Error("The tenancy invite answer was empty.");
      }
      return tenancyInvite;
    },
  });
}
