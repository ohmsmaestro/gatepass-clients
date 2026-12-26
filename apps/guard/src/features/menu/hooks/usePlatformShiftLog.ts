import { isInvalidCursorError } from "@gatepass/api-client";
import { useQuery } from "@tanstack/react-query";
import { guardApi } from "../../../data/api/guardApi";
import type { ShiftLogEntry } from "../../../data/repositories/gateCache";
import { ensureGuardToken } from "../../../services/session/guardSession";
import { useDeviceStore } from "../../../state/deviceStore";

/** Pages of 96 fetched at most: far more than one shift at one gate writes. */
const MAXIMUM_PAGES = 5;

/**
 * `GET /guard/shift/log`: the platform's log of this shift, for the rows
 * this phone did not write itself. Fetched only while online; with no
 * signal, or when the call fails, 96 shows the phone's own log alone.
 */
export function usePlatformShiftLog(): ShiftLogEntry[] {
  const isOnline = useDeviceStore((device) => device.connectivity === "online");
  const query = useQuery({
    queryKey: ["guard", "shiftLog"],
    enabled: isOnline,
    async queryFn(): Promise<ShiftLogEntry[]> {
      if (!(await ensureGuardToken())) {
        return [];
      }
      let entries: ShiftLogEntry[] = [];
      let cursor: string | null = null;
      let hasRestarted = false;
      for (let page = 0; page < MAXIMUM_PAGES; page += 1) {
        let logPage: Awaited<ReturnType<typeof guardApi.getShiftLog>>;
        try {
          logPage = await guardApi.getShiftLog(cursor);
        } catch (thrownValue) {
          // A cursor the platform no longer takes: once, from the first page.
          if (
            cursor === null ||
            hasRestarted ||
            !isInvalidCursorError(thrownValue)
          ) {
            throw thrownValue;
          }
          hasRestarted = true;
          entries = [];
          cursor = null;
          page = -1;
          continue;
        }
        for (const item of logPage.items) {
          entries.push({
            eventId: item.id,
            atMilliseconds: Date.parse(item.at),
            kind: item.kind,
            filter:
              item.filter === undefined || item.filter === "NONE"
                ? null
                : item.filter,
            title: item.title,
            detail: item.detail ?? null,
            isWaitingToUpload: false,
            isRejected: false,
          });
        }
        cursor = logPage.nextCursor ?? null;
        if (cursor === null) {
          break;
        }
      }
      return entries;
    },
    staleTime: 30_000,
    retry: false,
  });
  return query.data ?? EMPTY_LOG;
}

const EMPTY_LOG: ShiftLogEntry[] = [];
