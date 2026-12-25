import { isInviteCode } from "@gatepass/core";
import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../data/keys";
import { toAppError } from "../../../lib/errors";
import { resolveInviteLookup } from "../model/inviteLookup";

/**
 * Looks an invite up as soon as its code is complete
 * (`GET /public/invites/{code}`) and returns the card state for 07.
 */
export function useInvitePreview(inviteCode: string) {
  const apiClient = useApiClient();
  const isCodeComplete = isInviteCode(inviteCode);

  const inviteQuery = useQuery({
    queryKey: queryKeys.publicInvite(inviteCode),
    enabled: isCodeComplete,
    queryFn: async () => {
      const { data: invite } = await apiClient.GET("/public/invites/{code}", {
        params: { path: { code: inviteCode } },
      });
      if (!invite) {
        throw new Error("The invite answer was empty.");
      }
      return invite;
    },
  });

  return resolveInviteLookup({
    isCodeComplete,
    isLoading: inviteQuery.isFetching,
    invite: inviteQuery.data,
    error: inviteQuery.error ? toAppError(inviteQuery.error) : null,
  });
}
