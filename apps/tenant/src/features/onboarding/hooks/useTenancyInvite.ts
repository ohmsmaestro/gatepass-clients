import { reloadAccount, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../data/keys";

/** The terms the landlord entered: `GET /tenant/tenancy-invites/{inviteId}`. */
export function useTenancyInvite(inviteId: string | undefined) {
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

/**
 * "Confirm tenancy": `POST /tenant/tenancy-invites/{inviteId}/confirm`,
 * then reloads the account so the new home is in the memberships.
 */
export function useConfirmTenancyInvite() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (inviteId: string) => {
      const { data: tenancy } = await apiClient.POST(
        "/tenant/tenancy-invites/{inviteId}/confirm",
        {
          params: { path: { inviteId } },
          // No agreement is signed on this screen; it is offered later.
          body: { signAgreement: false },
        },
      );
      if (!tenancy) {
        throw new Error("The confirm answer was empty.");
      }
      try {
        await reloadAccount(apiClient);
      } catch {
        // The tenancy is confirmed; the memberships catch up on next load.
      }
      return tenancy;
    },
  });
}
