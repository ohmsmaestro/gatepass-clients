import { reloadAccount, useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../data/keys";
import { analytics } from "../../../lib/analytics";

/** The terms the landlord entered: `GET /tenant/tenancy-invites/{inviteId}`. */
export function useTenancyInvite(
  inviteId: string | undefined,
  options?: {
    /** Read again this often while a suggestion waits for the landlord. */
    refetchIntervalMilliseconds?: number;
  },
) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: queryKeys.tenancyInvite(inviteId ?? ""),
    enabled: inviteId !== undefined,
    refetchInterval: options?.refetchIntervalMilliseconds ?? false,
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
 * `signAgreement` is true when the landlord attached an agreement to the
 * invite: confirming then also signs it for the tenant (TEN-135).
 */
export function useConfirmTenancyInvite() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async ({
      inviteId,
      signAgreement,
    }: {
      inviteId: string;
      signAgreement: boolean;
    }) => {
      const { data: tenancy } = await apiClient.POST(
        "/tenant/tenancy-invites/{inviteId}/confirm",
        {
          params: { path: { inviteId } },
          body: { signAgreement },
        },
      );
      if (!tenancy) {
        throw new Error("The confirm answer was empty.");
      }
      analytics.track("tenancy_confirmed");
      analytics.track("signup_step_completed", { step: "review" });
      try {
        await reloadAccount(apiClient);
      } catch {
        // The tenancy is confirmed; the memberships catch up on next load.
      }
      return tenancy;
    },
  });
}
