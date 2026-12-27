import { useEffect, useState } from "react";
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import type { ShiftCounters } from "../../../data/repositories/gateCache";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import { useSyncStatus } from "../../../services/sync/useSyncStatus";
import { usePlatformShiftTotals } from "../../menu/hooks/usePlatformShiftTotals";

const COUNTER_NAMES = [
  "entries",
  "exits",
  "denied",
  "incidents",
  "walkIns",
] as const;

/** The platform's count of the shift and the phone's own at that moment. */
interface PlatformAnchor {
  platformTotals: ShiftCounters;
  phoneCounters: ShiftCounters;
}

/**
 * The platform's count plus what the phone has counted since it was read.
 * `null` when the phone's counters went back (a new shift began): the
 * anchor then belongs to the shift before.
 */
function countsFromAnchor(
  anchor: PlatformAnchor,
  phoneCounters: ShiftCounters,
): ShiftCounters | null {
  const hasRestarted = COUNTER_NAMES.some(
    (counterName) =>
      phoneCounters[counterName] < anchor.phoneCounters[counterName],
  );
  if (hasRestarted) {
    return null;
  }
  const shownCounters = { ...phoneCounters };
  for (const counterName of COUNTER_NAMES) {
    shownCounters[counterName] =
      anchor.platformTotals[counterName] +
      (phoneCounters[counterName] - anchor.phoneCounters[counterName]);
  }
  return shownCounters;
}

/**
 * Entries, exits and denials of the shift, and who is inside now.
 *
 * The counters are the platform's count of the shift, the same figures the
 * hand-over (98) and "Shift ended" (99) show, so the scanner, the menu and
 * the on-site list never disagree with them. The platform is asked once
 * everything on this phone is uploaded; what the phone does after that is
 * added on top until the next answer. With no signal, or before the first
 * answer, they are the phone's own counters.
 */
export function useGateCounts() {
  const phoneCounters = useLiveQuery(["guard_session"], () =>
    gateCache.shiftCounters(),
  );
  const insideCount = useLiveQuery(["visits_inside"], () =>
    gateCache.insideCount(),
  );
  const syncStatus = useSyncStatus();
  const phoneCountersKey = COUNTER_NAMES.map(
    (counterName) => phoneCounters[counterName],
  ).join(".");
  const platformTotals = usePlatformShiftTotals(
    syncStatus.pendingCount === 0,
    phoneCountersKey,
  );
  const [anchor, setAnchor] = useState<PlatformAnchor | null>(null);

  useEffect(() => {
    if (platformTotals !== null) {
      setAnchor({ platformTotals, phoneCounters: gateCache.shiftCounters() });
    }
  }, [platformTotals]);

  const counters =
    (anchor === null ? null : countsFromAnchor(anchor, phoneCounters)) ??
    phoneCounters;
  return { counters, insideCount };
}
