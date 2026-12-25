import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { toAppError } from "../../../shared/api/errors";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import {
  EMPTY_SETTLEMENT_LIST,
  type SettlementList,
} from "../model/settlements";

const MONEY_STALE_MILLISECONDS = 60 * 1000;

/**
 * `GET /landlord/payout-account`: the account, its hold, the verification
 * summary and the caretakers of 133. `account` is null before one is set.
 * The cache entry is the one the dashboard reads the hold from.
 */
export function usePayoutAccountSummary() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.payoutAccount(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    staleTime: MONEY_STALE_MILLISECONDS,
    queryFn: async () => {
      const { data: payoutAccount } = await apiClient.GET(
        "/landlord/payout-account",
        {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
        },
      );
      if (!payoutAccount) {
        throw new Error("The payout account answer was empty.");
      }
      return payoutAccount;
    },
  });
}

/**
 * `GET /landlord/settlements?month=`: the payouts of one `YYYY-MM` month
 * with the amount paid out and the next payout (133, 135).
 */
export function useSettlements(month: string) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.settlements(landlordProfileId ?? "", month),
    enabled: landlordProfileId !== null,
    staleTime: MONEY_STALE_MILLISECONDS,
    queryFn: async (): Promise<SettlementList> => {
      try {
        const { data: settlements } = await apiClient.GET(
          "/landlord/settlements",
          {
            params: {
              header: requireLandlordProfileHeader(landlordProfileId),
              query: { month },
            },
          },
        );
        return settlements ?? EMPTY_SETTLEMENT_LIST;
      } catch (thrownValue) {
        const error = toAppError(thrownValue);
        // The platform has no settlements yet (the endpoint answers 404):
        // that is the designed empty state, "No payouts yet", not an error.
        if (error.status === 404 || error.code === "NOT_FOUND") {
          return EMPTY_SETTLEMENT_LIST;
        }
        throw error;
      }
    },
  });
}

/**
 * How many tenants are told when the payout account changes: the occupied
 * units of `GET /landlord/dashboard` (the contract gives nothing closer).
 * `undefined` while it is not known. Shares the dashboard's cache entry.
 */
export function useTenantCount() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.dashboard(landlordProfileId ?? ""),
    enabled: landlordProfileId !== null,
    queryFn: async () => {
      const { data: dashboard } = await apiClient.GET("/landlord/dashboard", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      if (!dashboard) {
        throw new Error("The dashboard answer was empty.");
      }
      return dashboard;
    },
    select: (dashboard) => dashboard.units.occupied,
  });
}
