import { useApiClient } from "@gatepass/mobile-shell";
import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";
import type { AnsweredDispute, DisputeEvidence } from "../model/disputeView";

const DISPUTE_STALE_MILLISECONDS = 15 * 1000;

/**
 * `GET /landlord/disputes/{id}`: both versions of the record, the tenant's
 * statement and evidence, the days left and the status (131). Landlord
 * only; pass `isEnabled: false` otherwise. An HTTP 404 is thrown: the
 * screen then says the item is no longer available.
 */
export function useDispute(disputeId: string | null, isEnabled = true) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.dispute(landlordProfileId ?? "", disputeId ?? ""),
    enabled: isEnabled && landlordProfileId !== null && disputeId !== null,
    staleTime: DISPUTE_STALE_MILLISECONDS,
    queryFn: async () => {
      const { data: dispute } = await apiClient.GET("/landlord/disputes/{id}", {
        params: {
          header: requireLandlordProfileHeader(landlordProfileId),
          path: { id: disputeId ?? "" },
        },
      });
      if (!dispute) {
        throw new Error("The dispute answer was empty.");
      }
      return dispute;
    },
  });
}

/**
 * What `respond` answered for this dispute, when this phone sent the
 * response in this session; `null` otherwise. Read from the cache only:
 * the platform has no request for it.
 */
export function useAnsweredDispute(
  disputeId: string | null,
): AnsweredDispute | null {
  const landlordProfileId = useLandlordProfileId();
  const answeredDisputeQuery = useQuery<AnsweredDispute | null>({
    queryKey: queryKeys.disputeAnswer(landlordProfileId ?? "", disputeId ?? ""),
    enabled: false,
    queryFn: () => null,
    staleTime: Infinity,
    // Kept for the session, also while 131 is closed.
    gcTime: Infinity,
  });
  return answeredDisputeQuery.data ?? null;
}

/**
 * A link to show a piece of evidence: the one the dispute carries,
 * otherwise a short-lived one from `GET /landlord/files/{id}`. `url` is
 * `null` while it is fetched, when the fetch failed (`isUnavailable`) and
 * for evidence without a file.
 */
export function useDisputeEvidenceUrl(evidence: DisputeEvidence): {
  url: string | null;
  isLoading: boolean;
  isUnavailable: boolean;
} {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const fileId = evidence.fileId ?? null;
  const needsLink = evidence.url === undefined && fileId !== null;
  const fileLinkQuery = useQuery({
    queryKey: queryKeys.file(landlordProfileId ?? "", fileId ?? ""),
    enabled: needsLink && landlordProfileId !== null,
    // The link is short-lived: never served from an old answer.
    staleTime: 0,
    gcTime: 0,
    queryFn: async () => {
      const { data: fileLink } = await apiClient.GET("/landlord/files/{id}", {
        params: {
          header: requireLandlordProfileHeader(landlordProfileId),
          path: { id: fileId ?? "" },
        },
      });
      if (!fileLink) {
        throw new Error("The file answer was empty.");
      }
      return fileLink;
    },
  });
  return {
    url: evidence.url ?? fileLinkQuery.data?.url ?? null,
    isLoading: needsLink && fileLinkQuery.isPending,
    isUnavailable: needsLink && fileLinkQuery.isError,
  };
}
