import { useLiveQuery } from "../../../data/db/useLiveQuery";
import { gateCache } from "../../../data/repositories/gateCacheRepository";

/** Entries, exits and denials of the shift, and who is inside now. */
export function useGateCounts() {
  const counters = useLiveQuery(["guard_session"], () =>
    gateCache.shiftCounters(),
  );
  const insideCount = useLiveQuery(["visits_inside"], () =>
    gateCache.insideCount(),
  );
  return { counters, insideCount };
}
