import { AppError, type Schema } from "@gatepass/api-client";
import { establishSession, useApiClient } from "@gatepass/mobile-shell";
import { useCallback } from "react";
import { resolveLandlordContext } from "../../../shared/bootstrap/landlordContext";
import { createLandlordOnboardingPolicy } from "../../../shared/bootstrap/onboardingProgress";
import { usePendingInviteStore } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import { useChosenRoleStore } from "../../../shared/bootstrap/chosenRole";

/** Client-side code: the account signed in but has no place in this app. */
export const NO_LANDLORD_ACCESS_CODE = "NO_LANDLORD_ACCESS";

/**
 * Turns the answer of a sign-in, a new-device check or a sign-up into the
 * running session. The root navigator then swaps to set-up or the main app
 * by itself; the calling screen does not navigate.
 *
 * Two landlord rules are applied before the session starts:
 * - an invite the user chose to accept on an existing account is accepted
 *   with the new access token (`POST /auth/invites/{code}/accept`);
 * - an account with no landlord or caretaker membership is signed out again
 *   and the call throws `NO_LANDLORD_ACCESS` (TICKETS LND-121).
 */
export function useSessionEntry() {
  const apiClient = useApiClient();
  return useCallback(
    async (
      authSession: Schema<"AuthSession">,
      options?: { pinSet?: boolean },
    ) => {
      // The session is not stored yet, so these calls carry the token themselves.
      const authorizationHeaders = {
        Authorization: `Bearer ${authSession.accessToken}`,
      };
      let memberships = authSession.memberships;
      let inviteError: AppError | null = null;

      const pendingInvite = usePendingInviteStore.getState();
      if (
        pendingInvite.inviteCode !== null &&
        pendingInvite.intent === "acceptAfterSignIn"
      ) {
        try {
          const { data: refreshedMemberships } = await apiClient.POST(
            "/auth/invites/{code}/accept",
            {
              params: { path: { code: pendingInvite.inviteCode } },
              headers: authorizationHeaders,
            },
          );
          if (refreshedMemberships) {
            memberships = refreshedMemberships;
          }
        } catch (thrownValue) {
          inviteError = thrownValue instanceof AppError ? thrownValue : null;
        }
        pendingInvite.clear();
      }

      if (resolveLandlordContext(memberships) === null) {
        try {
          await apiClient.POST("/auth/logout", {
            headers: authorizationHeaders,
          });
        } catch {
          // Nothing was stored on the phone; the platform session expires.
        }
        throw (
          inviteError ??
          new AppError({
            code: NO_LANDLORD_ACCESS_CODE,
            message: copy.noAccess.heading,
          })
        );
      }

      // A landlord or caretaker signed in: the role this phone remembers.
      useChosenRoleStore.getState().remember("landlord");
      return establishSession({
        apiClient,
        authSession: { ...authSession, memberships },
        pinSet: options?.pinSet,
        needsOnboarding: createLandlordOnboardingPolicy(apiClient),
      });
    },
    [apiClient],
  );
}
