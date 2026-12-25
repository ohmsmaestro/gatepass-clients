import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "../../../data/keys";
import { fetchHousehold } from "../api/householdApi";

/**
 * The household members of the active home: `GET /tenant/household`. Read
 * by Household (58), Me (48), Settings (49). Disabled without an active home.
 */
export function useHousehold(options?: { isEnabled?: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.household(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.household,
    queryFn: () => fetchHousehold(apiClient),
  });
}
