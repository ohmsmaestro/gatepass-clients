import {
  reloadAccount,
  useApiClient,
  useAppLockStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { reconnectRealtime } from "../data/realtime";
import {
  finishReconnectSync,
  useIsReconnectSyncPending,
} from "../data/reconnectSync";
import {
  topUpOfflinePassMaterial,
  uploadOfflinePassQueue,
} from "../features/passes/shared";
import { pollPendingPayment } from "../features/payments";
import { pollPendingPowerPurchase } from "../features/power";
import { can, resolveTenantContext } from "../lib/access";
import { useIsOnline } from "../lib/connectivity";

/** A step that fails does not stop the ones after it. */
async function attempt(step: () => Promise<unknown>): Promise<void> {
  try {
    await step();
  } catch {
    // Each part has its own retry (backoff, the next focus, the next poll).
  }
}

/**
 * The sync on reconnect (TEN-115; SYSTEM_DESIGN section 8), run once per
 * return of the connection while the app is unlocked, in this order:
 *
 * 1. the access token is renewed if it ran out (`GET /auth/me` goes
 *    through the API client's single-flight refresh);
 * 2. the offline pass queue is uploaded in one `offline-batch` call;
 * 3. `GET /tenant/pass-options` tops up the reserved gate codes, after the
 *    device pass key was registered again if it is close to expiry;
 * 4. paused mutations resume;
 * 5. the queries on screen are read again;
 * 6. the live connection is opened again;
 * 7. a payment or an electricity purchase under way is asked for.
 *
 * Mounted once, by the signed-in stack.
 */
export function useReconnectSync(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const isOnline = useIsOnline();
  const isPending = useIsReconnectSyncPending();
  const isUnlocked = useAppLockStore(
    (lock) => lock.status !== "locked" && lock.status !== "lockedOut",
  );

  useEffect(() => {
    if (!isOnline || !isPending || !isUnlocked) {
      return;
    }
    void (async () => {
      await attempt(() => reloadAccount(apiClient));
      const session = useSessionStore.getState();
      const tenancyId = session.activeTenancyId;
      const tenantContext = resolveTenantContext(
        session.memberships,
        tenancyId,
      );
      if (tenancyId !== null && can(tenantContext, "passes.manage")) {
        await attempt(() =>
          uploadOfflinePassQueue(apiClient, queryClient, tenancyId),
        );
        await attempt(() =>
          topUpOfflinePassMaterial(apiClient, queryClient, tenancyId),
        );
      }
      await attempt(() => queryClient.resumePausedMutations());
      await attempt(() =>
        queryClient.invalidateQueries({ refetchType: "active" }),
      );
      reconnectRealtime();
      await attempt(() => pollPendingPayment(apiClient, queryClient));
      await attempt(() => pollPendingPowerPurchase(apiClient, queryClient));
    })().finally(finishReconnectSync);
    // The sequence is not cancelled when the connection drops midway: the
    // steps fail by themselves and going offline arms the next run.
  }, [apiClient, queryClient, isOnline, isPending, isUnlocked]);
}
