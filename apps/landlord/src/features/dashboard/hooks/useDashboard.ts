import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

/**
 * `GET /landlord/dashboard`: the current cycle's collections, the "Needs
 * you" queue and the units due this cycle. Everyone who acts for the
 * landlord may ask; `moneyVisible` is false for a caretaker who does not
 * see the ledger, and the amounts are then left out. Pass `isEnabled:
 * false` to read nothing (118 only asks while a dispute is open).
 */
export function useDashboard(isEnabled = true) {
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
