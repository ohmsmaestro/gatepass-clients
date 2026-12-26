import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { queryKeys, staleTimes } from "../../../data/keys";
import { fetchDataExport, requestDataExport } from "../api/privacyApi";

/**
 * "Prepare my data": `POST /tenant/privacy/export`. A request that is
 * already running (`EXPORT_ALREADY_REQUESTED`) is read with
 * `GET /tenant/privacy/export` and answered instead, so success always
 * leads to 61. `mutate()` takes no variables.
 */
export function useRequestDataExport() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => requestDataExport(apiClient),
    onSuccess(dataExport) {
      analytics.track("data_export_requested");
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        queryClient.setQueryData(queryKeys.privacyExport(tenancyId), dataExport);
      }
    },
  });
}

/**
 * The export being prepared: `GET /tenant/privacy/export` (61). A missing
 * request (404) is an error the screen ignores: it then shows the designed
 * "being prepared" words.
 */
export function useDataExport() {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.privacyExport(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.privacyExport,
    retry: false,
    queryFn: () => fetchDataExport(apiClient),
  });
}
