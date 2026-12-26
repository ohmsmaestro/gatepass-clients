import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { queryKeys } from "../../../data/keys";
import { useIsReconnectSyncPending } from "../../../data/reconnectSync";
import { useCan } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { ensureDevicePassKey } from "../offline/devicePassKey";

/**
 * Keeps this phone's pass-signing key registered while the main app is
 * open: on start, when the active home changes and when the connection
 * returns (then as step 3 of the reconnect sequence, app/useReconnectSync.ts). The key is first made and registered at Create PIN; this is
 * the fallback for a phone that missed it, and what renews the key before
 * it expires. Silent: a failure is retried on the next of those moments.
 * A new registration re-reads the form data, which brings the reserved
 * gate codes the phone signs offline passes with.
 */
export function useDevicePassKeyRegistration(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const canManagePasses = useCan("passes.manage");
  const isOnline = useIsOnline();
  const isReconnectSyncPending = useIsReconnectSyncPending();

  useEffect(() => {
    if (
      activeTenancyId === null ||
      !canManagePasses ||
      !isOnline ||
      isReconnectSyncPending
    ) {
      return;
    }
    void ensureDevicePassKey(apiClient)
      .then(() =>
        // The answer of an earlier read may predate the registration.
        queryClient.invalidateQueries({
          queryKey: queryKeys.passOptions(activeTenancyId),
        }),
      )
      .catch(() => undefined);
  }, [
    apiClient,
    queryClient,
    activeTenancyId,
    canManagePasses,
    isOnline,
    isReconnectSyncPending,
  ]);
}
