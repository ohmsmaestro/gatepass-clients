import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import type { LandlordLegalDocumentType } from "../model/legalFallback";

const ONE_DAY_MILLISECONDS = 24 * 60 * 60 * 1000;

/**
 * `GET /auth/legal/{type}`: the current privacy policy or landlord terms
 * (147, 148). Public, so it also works signed out (from the consent line of
 * 106) and carries no landlord profile. Fresh for 24 hours.
 */
export function useLegalDocument(documentType: LandlordLegalDocumentType) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: queryKeys.legalDocument(documentType),
    staleTime: ONE_DAY_MILLISECONDS,
    queryFn: async () => {
      const { data: legalDocument } = await apiClient.GET(
        "/auth/legal/{type}",
        { params: { path: { type: documentType } } },
      );
      if (!legalDocument) {
        throw new Error("The legal document answer was empty.");
      }
      return legalDocument;
    },
  });
}
