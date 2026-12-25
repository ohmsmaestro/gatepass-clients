import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "../../../data/keys";
import { fetchPowerQuotes } from "../api/powerApi";
import { PRESET_AMOUNTS_KOBO } from "../model/power";

/**
 * Fee and estimated units of the four preset amounts for one meter, in one
 * call: `GET /tenant/power/quote`. Not retried: `VENDING_UNAVAILABLE` and
 * `POWER_AMOUNT_OUT_OF_RANGE` are answers the screen shows.
 */
export function usePowerQuotes(meterId: string | null) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.powerQuotes(activeTenancyId ?? "", meterId ?? ""),
    enabled: activeTenancyId !== null && meterId !== null,
    staleTime: staleTimes.powerQuotes,
    retry: false,
    queryFn: () => fetchPowerQuotes(apiClient, meterId ?? "", PRESET_AMOUNTS_KOBO),
  });
}
