import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "../../../data/keys";
import { fetchMeters, fetchPowerPurchases } from "../api/powerApi";

/**
 * The saved meters of the active home: `GET /tenant/meters`. Read by Buy
 * power (46), the meter switcher and the Electricity row of Bills (34).
 * Pass `isEnabled: false` for a member who may not buy power.
 */
export function useMeters(options?: { isEnabled?: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.meters(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.meters,
    queryFn: () => fetchMeters(apiClient),
  });
}

/**
 * The newest electricity purchases: `GET /tenant/power/purchases`. Read by
 * "Recent tokens" (46) and by the token view when it is opened with a
 * receipt reference only.
 */
export function usePowerPurchases(options?: { isEnabled?: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.powerPurchases(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.powerPurchases,
    queryFn: () => fetchPowerPurchases(apiClient),
  });
}
