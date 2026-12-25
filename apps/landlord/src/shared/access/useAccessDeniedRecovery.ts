import {
  reloadAccount,
  useApiClient,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { navigationRef } from "../../navigation/navigationRef";
import { toAppError } from "../api/errors";
import {
  type LandlordContext,
  resolveLandlordContext,
} from "../bootstrap/landlordContext";

/** At most one `/auth/me` reload in this many milliseconds. */
const RELOAD_INTERVAL_MILLISECONDS = 10_000;

/** What gating depends on: role, profile, permissions and properties. */
function contextSignature(landlordContext: LandlordContext | null): string {
  if (landlordContext === null) {
    return "none";
  }
  if (landlordContext.role === "LANDLORD") {
    return `LANDLORD:${landlordContext.landlordProfileId}`;
  }
  return [
    "CARETAKER",
    landlordContext.landlordProfileId,
    [...landlordContext.permissions].sort().join(","),
    [...landlordContext.propertyIds].sort().join(","),
  ].join(":");
}

/**
 * `403 ACCESS_DENIED` on any call refetches `GET /auth/me` (SYSTEM_DESIGN
 * section 8, TICKETS LND-114). When the membership or its permissions
 * changed, the context is rebuilt from the new memberships and the stack
 * is reset to the Overview; when the membership is gone the root navigator
 * shows the "no landlord account" notice by itself. Mounted once.
 */
export function useAccessDeniedRecovery(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();

  useEffect(() => {
    let lastReloadAt = 0;
    let isReloading = false;

    async function reloadAfterRefusal() {
      const session = useSessionStore.getState();
      const isSignedIn =
        session.status === "signedIn" || session.status === "onboarding";
      if (
        !isSignedIn ||
        isReloading ||
        Date.now() - lastReloadAt < RELOAD_INTERVAL_MILLISECONDS
      ) {
        return;
      }
      isReloading = true;
      lastReloadAt = Date.now();
      const signatureBefore = contextSignature(
        resolveLandlordContext(session.memberships),
      );
      try {
        const account = await reloadAccount(apiClient);
        if (account === null) {
          return;
        }
        const contextAfter = resolveLandlordContext(
          useSessionStore.getState().memberships,
        );
        if (contextSignature(contextAfter) === signatureBefore) {
          return;
        }
        if (contextAfter !== null && navigationRef.isReady()) {
          const rootRouteNames = navigationRef.getRootState()?.routeNames ?? [];
          if (rootRouteNames.includes("MainTabs")) {
            navigationRef.reset({ index: 0, routes: [{ name: "MainTabs" }] });
          }
        }
        // Everything was read with the old permissions.
        void queryClient.invalidateQueries();
      } catch {
        // Offline or refused: the next refusal tries again.
      } finally {
        isReloading = false;
      }
    }

    function handleError(thrownValue: unknown) {
      if (toAppError(thrownValue).code === "ACCESS_DENIED") {
        void reloadAfterRefusal();
      }
    }

    const stopWatchingQueries = queryClient
      .getQueryCache()
      .subscribe((event) => {
        if (event.type === "updated" && event.action.type === "error") {
          handleError(event.action.error);
        }
      });
    const stopWatchingMutations = queryClient
      .getMutationCache()
      .subscribe((event) => {
        if (event.type === "updated" && event.action.type === "error") {
          handleError(event.action.error);
        }
      });
    return () => {
      stopWatchingQueries();
      stopWatchingMutations();
    };
  }, [apiClient, queryClient]);
}
