import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import { useVerifiedIdentityStore } from "../../../shared/bootstrap/registrationDraft";

/**
 * The verified legal name the payout account must match. Straight after the
 * identity check it is in memory; after a restart it is read from
 * `GET /landlord/account` (`profile.legalName`). `method` is only known in
 * the run that did the check.
 */
export function useVerifiedIdentity() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const rememberedLegalName = useVerifiedIdentityStore(
    (identity) => identity.legalName,
  );
  const method = useVerifiedIdentityStore((identity) => identity.method);

  const accountQuery = useQuery({
    queryKey: queryKeys.account(landlordProfileId ?? ""),
    enabled: !rememberedLegalName && landlordProfileId !== null,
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

  const legalName =
    rememberedLegalName || accountQuery.data?.profile.legalName || null;
  return { legalName: legalName ? legalName.toUpperCase() : null, method };
}
