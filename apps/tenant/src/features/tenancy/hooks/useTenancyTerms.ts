import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { afterTenancyTermsChanged } from "../../../data/invalidate";
import { queryKeys, staleTimes } from "../../../data/keys";
import {
  type CreateProposalRequest,
  type Tenancy,
  acceptProposal,
  createProposal,
  fetchAgreementUrl,
  fetchProposal,
  signTenancyDocument,
} from "../api/tenancyApi";

/** The proposal under review (32): `GET /tenant/tenancy/proposals/{id}`, always fresh. */
export function useProposal(proposalId: string | undefined) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.proposal(activeTenancyId ?? "", proposalId ?? ""),
    enabled: activeTenancyId !== null && proposalId !== undefined,
    staleTime: staleTimes.proposal,
    queryFn: () => fetchProposal(apiClient, proposalId ?? ""),
  });
}

/** Whatever answered or refused a proposal, the tenancy card and the proposal are read again. */
function useTermsRefresh() {
  const queryClient = useQueryClient();
  return (proposalId?: string) => {
    const tenancyId = useSessionStore.getState().activeTenancyId;
    if (tenancyId === null) {
      return;
    }
    void afterTenancyTermsChanged(queryClient, tenancyId);
    if (proposalId !== undefined) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.proposal(tenancyId, proposalId),
      });
    }
  };
}

/**
 * "Accept": `POST /tenant/tenancy/proposals/{id}/accept`. Never optimistic:
 * the tenancy card takes the new terms from the answer. Throws
 * `PROPOSAL_NOT_OPEN` and `PROPOSAL_EXPIRED` as `AppError`.
 */
export function useAcceptProposal() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const refreshTerms = useTermsRefresh();
  return useMutation({
    mutationFn: (proposalId: string) => acceptProposal(apiClient, proposalId),
    onSuccess(answer) {
      analytics.track("terms_proposal_answered", { answer: "accepted" });
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        queryClient.setQueryData<Tenancy>(
          queryKeys.tenancyDetail(tenancyId),
          answer.tenancy,
        );
      }
    },
    onSettled(_answer, _error, proposalId) {
      refreshTerms(proposalId);
    },
  });
}

/**
 * "Send counter-offer" and the suggestion on a tenancy invite:
 * `POST /tenant/tenancy/proposals`. `tenancyId` names the home of an
 * invite that is not the active home yet. Throws `PROPOSAL_NOT_OPEN`.
 */
export function useCreateProposal() {
  const apiClient = useApiClient();
  const refreshTerms = useTermsRefresh();
  return useMutation({
    mutationFn: ({
      request,
      tenancyId,
    }: {
      request: CreateProposalRequest;
      tenancyId?: string;
    }) => createProposal(apiClient, request, tenancyId),
    onSuccess(_proposal, { request }) {
      if (request.parentProposalId === undefined) {
        // "Suggest a change" on a tenancy invite (13).
        analytics.track("tenancy_change_suggested");
      } else {
        analytics.track("terms_proposal_answered", { answer: "countered" });
      }
    },
    onSettled(_proposal, _error, { request }) {
      refreshTerms(request.parentProposalId);
    },
  });
}

/** "Sign agreement": `POST /tenant/tenancy/documents/{id}/sign`; the pill becomes "Co-signed" on the answer. */
export function useSignAgreement() {
  const apiClient = useApiClient();
  const refreshTerms = useTermsRefresh();
  return useMutation({
    mutationFn: (documentId: string) =>
      signTenancyDocument(apiClient, documentId),
    onSuccess() {
      refreshTerms();
    },
  });
}

/**
 * The agreement's read URL, asked for when the viewer opens it. The URL
 * lives five minutes and is never cached.
 */
export function useAgreementUrl() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: (fileId: string) => fetchAgreementUrl(apiClient, fileId),
  });
}
