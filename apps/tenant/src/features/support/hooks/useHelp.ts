import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "../../../data/keys";
import { fetchHelp } from "../api/supportApi";

/** Questions and contact details of 64: `GET /tenant/help`, kept for a day. */
export function useHelp() {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.help(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.help,
    queryFn: () => fetchHelp(apiClient),
  });
}
