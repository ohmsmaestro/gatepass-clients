import {
  type SessionMemberships,
  reloadAccount,
  useApiClient,
  useAppLockStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";
import { create } from "zustand";
import { copy } from "../copy/en";
import { purgeTenancy } from "../data/invalidate";
import { queryKeys } from "../data/keys";
import { ensureDevicePassKey } from "../features/passes/shared";
import { destroyOfflinePassMaterial } from "../features/passes/shared";
import { can, resolveTenantContext } from "../lib/access";
import { showAppToast } from "../lib/appToast";

/**
 * The user's place in their homes while the app is open (TEN-107, PRD
 * section 5): `me` is read again when the app comes to the foreground and
 * after a refusal (`ACCESS_DENIED`, `TENANCY_NOT_ACTIVE`; lib/globalErrors).
 * When the answer no longer has the active home (the member was removed or
 * the tenancy ended), everything cached for it leaves memory, the pass key
 * and the offline queue for it are destroyed, and the app moves to another
 * home with a toast, or to the "no home" screen when there is none.
 */

interface HomeAccessState {
  /** "House 12" of the home last lost in this run of the app, for the NoHome title. */
  lostUnitLabel: string | null;
  /**
   * True while a user without a home is partway through joining one
   * (invite review, "tenancy linked"): the root keeps that flow on screen
   * although the account already has the new home.
   */
  isJoiningHome: boolean;
}

export const useHomeAccessStore = create<HomeAccessState>()(() => ({
  lostUnitLabel: null,
  isJoiningHome: false,
}));

/** Whether the signed-in account has a home it can act in right now. */
export function useHasHome(): boolean {
  return useSessionStore(
    (session) =>
      resolveTenantContext(session.memberships, session.activeTenancyId) !==
      null,
  );
}

/** `me` is not read again on foreground more often than this. */
const FOREGROUND_RELOAD_GAP_MILLISECONDS = 30_000;

function unitLabelOf(
  memberships: SessionMemberships | null,
  tenancyId: string,
): string | null {
  return resolveTenantContext(memberships, tenancyId)?.unitLabel ?? null;
}

/**
 * Mounted once for the whole app (App.tsx): notices the active home
 * leaving the account, whatever caused the account to be read again.
 */
export function useHomeAccessWatch(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();

  useEffect(
    () =>
      useSessionStore.subscribe((session, previousSession) => {
        if (session.status === "signedOut" || session.status === "booting") {
          if (useHomeAccessStore.getState().lostUnitLabel !== null) {
            useHomeAccessStore.setState({ lostUnitLabel: null });
          }
          return;
        }
        const previousTenancyId = previousSession.activeTenancyId;
        if (
          previousTenancyId === null ||
          session.memberships === previousSession.memberships ||
          session.memberships === null
        ) {
          return;
        }
        const lostUnitLabel = unitLabelOf(
          previousSession.memberships,
          previousTenancyId,
        );
        const isStillHome =
          resolveTenantContext(session.memberships, previousTenancyId) !== null;
        if (lostUnitLabel === null || isStillHome) {
          return;
        }

        // The active home is gone from the account.
        purgeTenancy(queryClient, previousTenancyId);
        useHomeAccessStore.setState({ lostUnitLabel });
        const nextContext = resolveTenantContext(
          session.memberships,
          session.activeTenancyId,
        );
        if (nextContext !== null) {
          showAppToast(copy.foundation.noHome.switched(lostUnitLabel));
        }
        void destroyOfflinePassMaterial(previousTenancyId)
          .then(async () => {
            // The home the app moved to gets a pass key of its own.
            if (nextContext === null || !can(nextContext, "passes.manage")) {
              return;
            }
            await ensureDevicePassKey(apiClient);
            await queryClient.invalidateQueries({
              queryKey: queryKeys.passOptions(nextContext.tenancyId),
            });
          })
          .catch(() => undefined);
      }),
    [apiClient, queryClient],
  );
}

/**
 * Reads `me` again each time the unlocked app returns to the foreground,
 * so a removal or a changed permission made while it was away shows at
 * once. Mounted by the main app and by the "no home" screens.
 */
export function useAccountRefreshOnForeground(): void {
  const apiClient = useApiClient();

  useEffect(() => {
    let lastReloadAt = Date.now();
    const appStateSubscription = AppState.addEventListener(
      "change",
      (appState) => {
        const lockStatus = useAppLockStore.getState().status;
        const now = Date.now();
        if (
          appState !== "active" ||
          lockStatus === "locked" ||
          lockStatus === "lockedOut" ||
          useSessionStore.getState().status !== "signedIn" ||
          now - lastReloadAt < FOREGROUND_RELOAD_GAP_MILLISECONDS
        ) {
          return;
        }
        lastReloadAt = now;
        void reloadAccount(apiClient).catch(() => undefined);
      },
    );
    return () => appStateSubscription.remove();
  }, [apiClient]);
}
