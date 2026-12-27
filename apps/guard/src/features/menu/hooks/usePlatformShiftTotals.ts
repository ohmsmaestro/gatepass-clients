import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { Schema } from "@gatepass/api-client";
import { guardApi } from "../../../data/api/guardApi";
import { ensureGuardToken } from "../../../services/session/guardSession";
import { useDeviceStore } from "../../../state/deviceStore";

/**
 * `shiftSoFar` of `GET /guard/shift/current`: what the platform has counted
 * on this shift, the figures 99 · Shift ended will show. `null` with no
 * signal, before the first answer or when the call fails: the screen then
 * shows the phone's own counters.
 *
 * `refreshKey` changes when the phone's own counters change (a check-in,
 * an exit, a denial): the totals are then read again, and the last answer
 * stays on screen meanwhile.
 */
export function usePlatformShiftTotals(
  isEnabled: boolean,
  refreshKey = "",
): Schema<"GuardShiftTotals"> | null {
  const isOnline = useDeviceStore((device) => device.connectivity === "online");
  const query = useQuery({
    queryKey: ["guard", "shiftSoFar", refreshKey],
    enabled: isOnline && isEnabled,
    async queryFn(): Promise<Schema<"GuardShiftTotals"> | null> {
      if (!(await ensureGuardToken())) {
        return null;
      }
      const briefing = await guardApi.getCurrentShift();
      return briefing.shiftSoFar ?? null;
    },
    placeholderData: keepPreviousData,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  return isOnline && isEnabled ? (query.data ?? null) : null;
}
