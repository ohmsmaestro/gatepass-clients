import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The tenancy requests as plain functions over the typed client; the hooks
 * wrap them with the query cache. Each acts in the active home
 * (`X-Tenancy-Id`) and throws `AppError` when the platform refuses.
 */
export type Tenancy = Schema<"TenantTenancy">;

/** The tenancy card (31): terms in force, history, documents: `GET /tenant/tenancy`. */
export async function fetchTenancy(
  apiClient: GatepassApiClient,
): Promise<Tenancy> {
  const { data: tenancy } = await apiClient.GET("/tenant/tenancy", {
    params: { header: tenancyHeader() },
  });
  if (!tenancy) {
    throw new Error("The tenancy answer was empty.");
  }
  return tenancy;
}

export type Proposal = Schema<"TenantProposal">;
export type ProposalAnswer = Schema<"TenantProposalAnswerResponse">;
export type CreateProposalRequest = Schema<"TenantCreateProposalRequest">;
export type TenancyDocument = Schema<"TenantTenancyDocument">;

/** A terms proposal, current against proposed: `GET /tenant/tenancy/proposals/{id}`. */
export async function fetchProposal(
  apiClient: GatepassApiClient,
  proposalId: string,
): Promise<Proposal> {
  const { data: proposal } = await apiClient.GET(
    "/tenant/tenancy/proposals/{id}",
    { params: { header: tenancyHeader(), path: { id: proposalId } } },
  );
  if (!proposal) {
    throw new Error("The proposal answer was empty.");
  }
  return proposal;
}

/**
 * "Accept": `POST /tenant/tenancy/proposals/{id}/accept`. Answers the
 * proposal and the tenancy with the new terms. Throws `PROPOSAL_NOT_OPEN`
 * and `PROPOSAL_EXPIRED`.
 */
export async function acceptProposal(
  apiClient: GatepassApiClient,
  proposalId: string,
): Promise<ProposalAnswer> {
  const { data: answer } = await apiClient.POST(
    "/tenant/tenancy/proposals/{id}/accept",
    { params: { header: tenancyHeader(), path: { id: proposalId } } },
  );
  if (!answer) {
    throw new Error("The accept answer was empty.");
  }
  return answer;
}

/**
 * "Send counter-offer" (with `parentProposalId`) or a suggestion on a
 * tenancy invite: `POST /tenant/tenancy/proposals`. `tenancyId` names the
 * home when it is not the active one yet (an invite under review). Throws
 * `PROPOSAL_NOT_OPEN`.
 */
export async function createProposal(
  apiClient: GatepassApiClient,
  request: CreateProposalRequest,
  tenancyId?: string,
): Promise<Proposal> {
  const { data: proposal } = await apiClient.POST("/tenant/tenancy/proposals", {
    params: {
      header: tenancyId ? { "X-Tenancy-Id": tenancyId } : tenancyHeader(),
    },
    body: request,
  });
  if (!proposal) {
    throw new Error("The proposal answer was empty.");
  }
  return proposal;
}

/** "Sign agreement": `POST /tenant/tenancy/documents/{id}/sign`. */
export async function signTenancyDocument(
  apiClient: GatepassApiClient,
  documentId: string,
): Promise<string> {
  const { data: signature } = await apiClient.POST(
    "/tenant/tenancy/documents/{id}/sign",
    { params: { header: tenancyHeader(), path: { id: documentId } } },
  );
  if (!signature) {
    throw new Error("The sign answer was empty.");
  }
  return signature.signedAt;
}

/** The short-lived read URL of the agreement PDF: `GET /tenant/files/{id}`. */
export async function fetchAgreementUrl(
  apiClient: GatepassApiClient,
  fileId: string,
): Promise<string> {
  const { data: download } = await apiClient.GET("/tenant/files/{id}", {
    params: { header: tenancyHeader(), path: { id: fileId } },
  });
  if (!download) {
    throw new Error("The file answer was empty.");
  }
  return download.url;
}
