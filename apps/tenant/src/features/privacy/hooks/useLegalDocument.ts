import { useApiClient } from "@gatepass/mobile-shell";
import type { GatepassApiClient } from "@gatepass/api-client";
import { type QueryClient, useQuery } from "@tanstack/react-query";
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

/** The documents a new account agrees to at sign-up. */
const SIGNUP_DOCUMENT_TYPES = ["TERMS", "PRIVACY"] as const;
export type SignupDocumentType = (typeof SIGNUP_DOCUMENT_TYPES)[number];

/**
 * The version of the Terms and of the Privacy notice the person could
 * read on this phone: the copy already in the cache (the one the document
 * screen showed), read from the platform when there is none. A document
 * that cannot be read has no entry, and its consent is then sent without
 * a version (the platform records the one in force).
 */
export async function readSignupDocumentVersions(
  apiClient: GatepassApiClient,
  queryClient: QueryClient,
): Promise<Partial<Record<SignupDocumentType, string>>> {
  const versions: Partial<Record<SignupDocumentType, string>> = {};
  await Promise.all(
    SIGNUP_DOCUMENT_TYPES.map(async (documentType) => {
      try {
        const legalDocument = await queryClient.ensureQueryData({
          queryKey: queryKeys.legalDocument(documentType),
          queryFn: () => fetchLegalDocument(apiClient, documentType),
        });
        versions[documentType] = legalDocument.version;
      } catch {
        // Left out: the version is optional.
      }
    }),
  );
  return versions;
}

/**
 * Drops the cached Terms and Privacy notice after the platform said the
 * version sent is no longer the one in force (`version` / `OUTDATED`),
 * so the next read shows the new text.
 */
export async function forgetSignupDocuments(
  queryClient: QueryClient,
): Promise<void> {
  await Promise.all(
    SIGNUP_DOCUMENT_TYPES.map((documentType) =>
      queryClient.resetQueries({
        queryKey: queryKeys.legalDocument(documentType),
      }),
    ),
  );
}
