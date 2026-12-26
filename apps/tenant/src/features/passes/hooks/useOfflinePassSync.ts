import type { GatepassApiClient } from "@gatepass/api-client";
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { copy } from "../../../copy/en";
import { afterPassChanged } from "../../../data/invalidate";
import { queryKeys } from "../../../data/keys";
import { useIsReconnectSyncPending } from "../../../data/reconnectSync";
import { useCan } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { showLocalNotification } from "../../../lib/localNotifications";
import { fetchPassOptions } from "../api/passesApi";
import { ensureDevicePassKey } from "../offline/devicePassKey";
import {
  forgetOfflinePasses,
  loadOfflinePasses,
  rejectedPassSentence,
  rememberOfflinePassContext,
  syncOfflinePasses,
  useOfflinePassStore,
} from "../offline/offlinePassCreation";

const FIRST_RETRY_MILLISECONDS = 2_000;
const LONGEST_RETRY_MILLISECONDS = 5 * 60_000;
/** Each wait is moved by up to this share either way, so phones do not retry together. */
const RETRY_JITTER = 0.2;

/** 2 s, 4 s, 8 s … up to 5 minutes, with jitter. */
export function retryDelayMilliseconds(
  failedAttempts: number,
  random: () => number = Math.random,
): number {
  const baseDelay = Math.min(
    LONGEST_RETRY_MILLISECONDS,
    FIRST_RETRY_MILLISECONDS * 2 ** Math.max(0, failedAttempts - 1),
  );
  return Math.round(baseDelay * (1 + RETRY_JITTER * (random() * 2 - 1)));
}

/**
 * One upload of the waiting passes of a home (`POST
 * /tenant/passes/offline-batch`): a refused pass raises a local
 * notification, then the pass lists, Home and the form data are re-read.
 * Throws when the request itself failed, so the caller can retry.
 */
export async function uploadOfflinePassQueue(
  apiClient: GatepassApiClient,
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  const outcome = await syncOfflinePasses(apiClient, tenancyId);
  for (const rejectedPass of outcome.rejected) {
    void showLocalNotification(
      copy.passes.offline.rejectedNotificationTitle,
      rejectedPassSentence(rejectedPass),
    );
  }
  if (outcome.accepted.length > 0 || outcome.rejected.length > 0) {
    await afterPassChanged(queryClient, tenancyId);
  }
}

/**
 * Step 3 of the reconnect sequence: the device pass key is registered
 * again when it is new or within 7 days of its expiry, then `GET
 * /tenant/pass-options` is read so the pool of reserved gate codes is
 * full again.
 */
export async function topUpOfflinePassMaterial(
  apiClient: GatepassApiClient,
  queryClient: QueryClient,
  tenancyId: string,
): Promise<void> {
  await ensureDevicePassKey(apiClient);
  await queryClient.fetchQuery({
    queryKey: queryKeys.passOptions(tenancyId),
    staleTime: 0,
    queryFn: async () => {
      const passOptions = await fetchPassOptions(apiClient);
      await rememberOfflinePassContext(tenancyId, passOptions);
      return passOptions;
    },
  });
}

/**
 * Keeps the offline pass queue of the signed-in app: reads it from the
 * phone's store at start and uploads the waiting passes of the active home
 * whenever the phone is online (`POST /tenant/passes/offline-batch`),
 * retrying a failed upload with backoff. After an upload the pass lists,
 * Home and the form data are re-read, which also tops up the reserved gate
 * codes. A refused pass raises a local notification.
 *
 * Mounted once, by the signed-in stack. On a reconnect the first upload
 * belongs to the reconnect sequence (app/useReconnectSync.ts); this hook
 * waits for it and then retries what is still waiting. Uploading while
 * the app is closed is the background task of offline/backgroundUpload.ts.
 */
export function useOfflinePassSync(): void {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const canManagePasses = useCan("passes.manage");
  const isOnline = useIsOnline();
  const isReconnectSyncPending = useIsReconnectSyncPending();
  const waitingCount = useOfflinePassStore(
    (offlinePasses) =>
      offlinePasses.items.filter(
        (item) => item.tenancyId === activeTenancyId && item.state === "WAITING",
      ).length,
  );

  useEffect(() => {
    // A new sign-in starts from what the phone's store holds for it.
    forgetOfflinePasses();
    void loadOfflinePasses().catch(() => undefined);
    return () => forgetOfflinePasses();
  }, []);

  useEffect(() => {
    if (
      activeTenancyId === null ||
      !canManagePasses ||
      !isOnline ||
      isReconnectSyncPending ||
      waitingCount === 0
    ) {
      return undefined;
    }
    let isStopped = false;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let failedAttempts = 0;

    const upload = () => {
      void uploadOfflinePassQueue(apiClient, queryClient, activeTenancyId).catch(
        () => {
          if (isStopped) {
            return;
          }
          failedAttempts += 1;
          retryTimer = setTimeout(upload, retryDelayMilliseconds(failedAttempts));
        },
      );
    };
    upload();

    return () => {
      isStopped = true;
      if (retryTimer !== null) {
        clearTimeout(retryTimer);
      }
    };
    // `waitingCount` restarts the upload when a pass is added while online.
  }, [
    apiClient,
    queryClient,
    activeTenancyId,
    canManagePasses,
    isOnline,
    isReconnectSyncPending,
    waitingCount,
  ]);
}
