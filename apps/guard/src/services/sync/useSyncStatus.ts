import { useEffect, useState } from "react";
import { useLiveQuery } from "../../data/db/useLiveQuery";
import { gateCache } from "../../data/repositories/gateCacheRepository";
import {
  type SyncUiStatus,
  deriveSyncUiStatus,
} from "../../domain/sync/syncPolicy";
import { useDeviceStore } from "../../state/deviceStore";
import { trustedNow } from "../clock/trustedClock";

const REFRESH_MILLISECONDS = 15_000;

/** Trusted now, re-read on an interval so "2 minutes ago" rules stay true. */
export function useTrustedNow(refreshMilliseconds = REFRESH_MILLISECONDS) {
  const [nowMilliseconds, setNowMilliseconds] = useState(trustedNow);
  useEffect(() => {
    const timer = setInterval(
      () => setNowMilliseconds(trustedNow()),
      refreshMilliseconds,
    );
    return () => clearInterval(timer);
  }, [refreshMilliseconds]);
  return nowMilliseconds;
}

/** How many uploads are waiting; follows the outbox tables. */
export function usePendingUploadCount(): number {
  return useLiveQuery(["outbox_events", "outbox_requests"], () =>
    gateCache.pendingCount(),
  );
}

/**
 * The sync status the chips, pills and strips show (SYSTEM_DESIGN section
 * 6.5): one derivation for 74, 75–80, 88, 94, 95 and 98.
 */
export function useSyncStatus(): SyncUiStatus {
  const isSyncing = useDeviceStore((device) => device.isSyncing);
  const connectivity = useDeviceStore((device) => device.connectivity);
  const lastSyncAt = useDeviceStore((device) => device.lastSyncAt);
  const isClockInDoubt = useDeviceStore((device) => device.isClockInDoubt);
  const pendingCount = usePendingUploadCount();
  const nowMilliseconds = useTrustedNow();
  return deriveSyncUiStatus({
    isRunning: isSyncing,
    isOnline: connectivity !== "offline",
    lastSyncAtMilliseconds: lastSyncAt === null ? null : Date.parse(lastSyncAt),
    nowMilliseconds,
    pendingCount,
    isClockInDoubt,
  });
}
