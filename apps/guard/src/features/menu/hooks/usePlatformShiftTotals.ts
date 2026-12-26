import { useQuery } from "@tanstack/react-query";
import type { Schema } from "@gatepass/api-client";
import { guardApi } from "../../../data/api/guardApi";
import { ensureGuardToken } from "../../../services/session/guardSession";
import { useDeviceStore } from "../../../state/deviceStore";

/**
 * `shiftSoFar` of `GET /guard/shift/current`: what the platform has counted
 * on this shift, the figures 99 · Shift ended will show. `null` with no
 * signal, while it loads or when the call fails: 98 then shows the phone's
 * own counters.
 */
export function usePlatformShiftTotals(
  isEnabled: boolean,
): Schema<"GuardShiftTotals"> | null {
  const isOnline = useDeviceStore((device) => device.connectivity === "online");
  const query = useQuery({
    queryKey: ["guard", "shiftSoFar"],
    enabled: isOnline && isEnabled,
    async queryFn(): Promise<Schema<"GuardShiftTotals"> | null> {
      if (!(await ensureGuardToken())) {
        return null;
      }
      const briefing = await guardApi.getCurrentShift();
      return briefing.shiftSoFar ?? null;
    },
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  return isOnline && isEnabled ? (query.data ?? null) : null;
}
