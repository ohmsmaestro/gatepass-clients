import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys, staleTimes } from "../../../data/keys";
import { type LegalDocumentType, fetchLegalDocument } from "../api/privacyApi";

/**
 * The current version of a legal document: `GET /auth/legal/{type}`. Works
 * before sign-in; a copy read earlier in this run is shown while offline.
 */
export function useLegalDocument(documentType: LegalDocumentType | undefined) {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: queryKeys.legalDocument(documentType ?? ""),
    enabled: documentType !== undefined,
    staleTime: staleTimes.legalDocument,
    queryFn: () => fetchLegalDocument(apiClient, documentType ?? "TERMS"),
  });
}
