import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

interface DashboardQueryOptions {
  /** Off for a caretaker without "sees the ledger": the request is never made. */
  isEnabled: boolean;
}

/**
 * `GET /landlord/dashboard`: the current cycle's collections, the "Needs
 * you" queue and the units due this cycle. Landlord, or a caretaker who
 * sees the ledger.
 */
export function useDashboard({ isEnabled }: DashboardQueryOptions) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.dashboard(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: dashboard } = await apiClient.GET("/landlord/dashboard", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      if (!dashboard) {
        throw new Error("The dashboard answer was empty.");
      }
      return dashboard;
    },
  });
}
