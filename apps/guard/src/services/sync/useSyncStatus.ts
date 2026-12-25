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
/** A cycle shorter than this never shows "Syncing…" (SYSTEM_DESIGN section 6.5). */
const SYNCING_SHOWN_AFTER_MILLISECONDS = 1_000;

/** True once `isRunning` has stayed true for a second; false at once when it ends. */
function useLongRunning(isRunning: boolean): boolean {
  const [isLongRunning, setIsLongRunning] = useState(false);
  useEffect(() => {
    if (!isRunning) {
      setIsLongRunning(false);
      return undefined;
    }
    const timer = setTimeout(
      () => setIsLongRunning(true),
      SYNCING_SHOWN_AFTER_MILLISECONDS,
    );
    return () => clearTimeout(timer);
  }, [isRunning]);
  return isRunning && isLongRunning;
}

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
 * 6.5): one derivation for 70, 73, 74, 75–80, 88, 94, 95 and 98, so every
 * screen says the same thing at the same moment.
 */
export function useSyncStatus(): SyncUiStatus {
  const isSyncing = useLongRunning(
    useDeviceStore((device) => device.isSyncing),
  );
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
