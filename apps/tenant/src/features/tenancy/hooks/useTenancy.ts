import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "../../../data/keys";
import { fetchTenancy } from "../api/tenancyApi";

/**
 * The tenancy of the active home: `GET /tenant/tenancy`. Read by the
 * tenancy card (31), Me (48) and Settings (49). Owner only: pass
 * `isEnabled: false` for a household member.
 */
export function useTenancy(options?: { isEnabled?: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.tenancyDetail(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null && (options?.isEnabled ?? true),
    staleTime: staleTimes.tenancyDetail,
    queryFn: () => fetchTenancy(apiClient),
  });
}
