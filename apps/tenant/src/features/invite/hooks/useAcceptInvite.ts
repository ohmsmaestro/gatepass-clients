import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation } from "@tanstack/react-query";

/**
 * A signed-in user joining another home: `POST /auth/invites/{code}/accept`.
 * Stores the new memberships and resolves the id of the tenancy invite to
 * review, when the invite was for a tenancy.
 */
export function useAcceptInvite() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (inviteCode: string) => {
      const { data: memberships } = await apiClient.POST(
        "/auth/invites/{code}/accept",
        { params: { path: { code: inviteCode } } },
      );
      if (!memberships) {
        throw new Error("The accept answer was empty.");
      }
      await useSessionStore.getState().setMemberships(memberships);
      const invitedTenancy = memberships.tenancies.find(
        (tenancy) => tenancy.status === "INVITED" && tenancy.inviteId,
      );
      return { inviteId: invitedTenancy?.inviteId };
    },
  });
}
