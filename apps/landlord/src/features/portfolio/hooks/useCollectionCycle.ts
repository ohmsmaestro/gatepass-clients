import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

interface CollectionCycleOptions {
  /** Off for a caretaker who does not see the ledger: the request is never made. */
  isEnabled: boolean;
}

/**
 * The key of the current collection cycle (`2026-12`), for "Collected ·
 * 2026/27" on 115. The property answer does not carry the cycle, so it is
 * read from `GET /landlord/dashboard`, sharing that screen's cached answer.
 */
export function useCollectionCycle({
  isEnabled,
}: CollectionCycleOptions): string | null {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const cycleQuery = useQuery({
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
    select: (dashboard) => dashboard.cycle,
  });
  return cycleQuery.data ?? null;
}
