import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

/**
 * How the landlord holds their units, chosen at sign-up (104): read from
 * `GET /landlord/account` (`profile.ownershipType`), the only place the
 * contract carries it. 113 uses it to default "I manage this for an
 * owner". `isSettled` is true once the answer or a failure is in, so the
 * form never waits on it for long.
 */
export function useOwnershipType(isEnabled: boolean) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const accountQuery = useQuery({
    // The same key and answer as the other readers of the account.
    queryKey: queryKeys.account(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    queryFn: async () => {
      const { data: account } = await apiClient.GET("/landlord/account", {
        params: { header: requireLandlordProfileHeader(landlordProfileId) },
      });
      if (!account) {
        throw new Error("The account answer was empty.");
      }
      return account;
    },
  });
  return {
    ownershipType: accountQuery.data?.profile.ownershipType ?? null,
    isSettled:
      !isEnabled || landlordProfileId === null || !accountQuery.isPending,
  };
}
