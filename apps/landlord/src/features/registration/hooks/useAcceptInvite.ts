import {
  type SessionAccount,
  reloadAccount,
  useApiClient,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import { createLandlordOnboardingPolicy } from "../../../shared/bootstrap/onboardingProgress";

interface AcceptedInvite {
  /**
   * Whether the account now owes a set-up step: a new landlord profile
   * still has to verify its identity (107); a caretaker owes nothing.
   */
  needsOnboarding: boolean;
}

/**
 * "Accept invite" on 103 for a user who is already signed in (TICKETS
 * LND-137): `POST /auth/invites/{code}/accept` joins the invite to the
 * current account and answers the refreshed memberships. The session then
 * takes the new memberships (`/auth/me`, or the answer itself when that
 * read fails) and the set-up gate is asked again. Password and PIN are
 * unchanged. Throws `INVITE_PHONE_MISMATCH`, `INVITE_EXPIRED`,
 * `INVITE_NOT_FOUND` or `INVALID_STATE_TRANSITION` as `AppError`.
 */
export function useAcceptInviteOnAccount() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    retry: false,
    mutationFn: async (inviteCode: string): Promise<AcceptedInvite> => {
      const { data: memberships } = await apiClient.POST(
        "/auth/invites/{code}/accept",
        { params: { path: { code: inviteCode } } },
      );
      if (!memberships) {
        throw new Error("The invite answer was empty.");
      }

      // The invite is accepted from here on: nothing below may fail the call.
      let account: SessionAccount | null = null;
      try {
        account = await reloadAccount(apiClient);
      } catch {
        // `/auth/me` could not be read; the answer above has what changed.
      }
      const session = useSessionStore.getState();
      if (account === null && session.user !== null) {
        await session.setMemberships(memberships);
        account = { user: session.user, memberships, pinSet: session.pinSet };
      }
      void queryClient.invalidateQueries({
        queryKey: queryKeys.publicInvite(inviteCode),
      });

      let needsOnboarding = session.status === "onboarding";
      if (account !== null) {
        try {
          needsOnboarding =
            await createLandlordOnboardingPolicy(apiClient)(account);
        } catch {
          // The gate keeps the answer it had.
        }
      }
      return { needsOnboarding };
    },
  });
}
