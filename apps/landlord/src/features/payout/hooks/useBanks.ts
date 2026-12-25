import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

const BANK_LIST_STALE_MILLISECONDS = 24 * 60 * 60 * 1000;

/**
 * `GET /landlord/banks`: every bank and microfinance bank, loaded once and
 * searched on the phone, so the picker's sub-line can show the live count.
 */
export function useBanks() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.banks(landlordProfileId ?? ""),
    staleTime: BANK_LIST_STALE_MILLISECONDS,
    queryFn: async () => {
      const { data: banks } = await apiClient.GET("/landlord/banks", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      return banks ?? [];
    },
  });
}
