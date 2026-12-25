import { type GatepassApiClient, type Schema, AppError } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * Every privacy request the app sends, as plain functions over the typed
 * client; the hooks wrap them with the query cache. The `/tenant/**` calls
 * act in the active home (`X-Tenancy-Id`); all throw `AppError` when the
 * platform refuses.
 */
export type Consent = Schema<"AuthConsent">;
export type ConsentType = Schema<"AuthConsentType">;
export type LegalDocumentType = Schema<"AuthLegalDocumentType">;
export type LegalDocumentContent = Schema<"AuthLegalDocument">;
export type DataExportStatus = Schema<"TenantDataExportStatus">;
export type AccountDeletion = Schema<"TenantAccountDeletion">;
export type AccountDeletionRequest = Schema<"TenantAccountDeletionRequest">;
export type DeletionReason = AccountDeletionRequest["reason"];
export type Wallet = Schema<"TenantWallet">;
export type Bank = Schema<"TenantBank">;
export type RefundAccountResolution = Schema<"TenantRefundAccountResolution">;

function requireAnswer<Answer>(answer: Answer | undefined, name: string): Answer {
  if (answer === undefined) {
    throw new Error(`The ${name} answer was empty.`);
  }
  return answer;
}

/** The user's consents with their times: `GET /auth/consents`. */
export async function fetchConsents(
  apiClient: GatepassApiClient,
): Promise<Consent[]> {
  const { data: consents } = await apiClient.GET("/auth/consents");
  return requireAnswer(consents, "consents");
}

/**
 * Grants or withdraws one consent: `PUT /auth/consents`. Answers the
 * consents after the change. Throws `CONSENT_REQUIRED` for Terms and
 * Privacy, which cannot be withdrawn while the account is active.
 */
export async function saveConsent(
  apiClient: GatepassApiClient,
  consentType: ConsentType,
  isGranted: boolean,
): Promise<Consent[]> {
  const { data: consents } = await apiClient.PUT("/auth/consents", {
    body: [{ type: consentType, granted: isGranted }],
  });
  return requireAnswer(consents, "consents");
}

/** The current version of a legal document: `GET /auth/legal/{type}`. Needs no session. */
export async function fetchLegalDocument(
  apiClient: GatepassApiClient,
  documentType: LegalDocumentType,
): Promise<LegalDocumentContent> {
  const { data: legalDocument } = await apiClient.GET("/auth/legal/{type}", {
    params: { path: { type: documentType } },
  });
  return requireAnswer(legalDocument, "legal document");
}

/** The export the platform is preparing, if any: `GET /tenant/privacy/export`. */
export async function fetchDataExport(
  apiClient: GatepassApiClient,
): Promise<DataExportStatus> {
  const { data: dataExport } = await apiClient.GET("/tenant/privacy/export", {
    params: { header: tenancyHeader() },
  });
  return requireAnswer(dataExport, "data export");
}

/**
 * "Prepare my data": `POST /tenant/privacy/export`. When one is already
 * running (`EXPORT_ALREADY_REQUESTED`) the existing request is read and
 * answered instead, so the caller always lands on 61.
 */
export async function requestDataExport(
  apiClient: GatepassApiClient,
): Promise<DataExportStatus> {
  try {
    const { data: dataExport } = await apiClient.POST(
      "/tenant/privacy/export",
      { params: { header: tenancyHeader() } },
    );
    return requireAnswer(dataExport, "data export");
  } catch (thrownValue) {
    if (
      !(thrownValue instanceof AppError) ||
      thrownValue.code !== "EXPORT_ALREADY_REQUESTED"
    ) {
      throw thrownValue;
    }
    return fetchDataExport(apiClient);
  }
}

/** The wallet balance that has to be refunded before deletion: `GET /tenant/wallet`. */
export async function fetchWallet(
  apiClient: GatepassApiClient,
): Promise<Wallet> {
  const { data: wallet } = await apiClient.GET("/tenant/wallet", {
    params: { header: tenancyHeader() },
  });
  return requireAnswer(wallet, "wallet");
}

/** The banks a refund can go to: `GET /tenant/banks`. */
export async function fetchBanks(
  apiClient: GatepassApiClient,
): Promise<Bank[]> {
  const { data: banks } = await apiClient.GET("/tenant/banks", {
    params: { header: tenancyHeader() },
  });
  return requireAnswer(banks, "banks");
}

/**
 * Name enquiry for the refund account:
 * `POST /tenant/account/deletion/refund-account/resolve`. Throws
 * `ACCOUNT_NOT_FOUND` and `PAYMENTS_PROVIDER_UNAVAILABLE`.
 */
export async function resolveRefundAccount(
  apiClient: GatepassApiClient,
  bankCode: string,
  accountNumber: string,
): Promise<RefundAccountResolution> {
  const { data: resolution } = await apiClient.POST(
    "/tenant/account/deletion/refund-account/resolve",
    {
      params: { header: tenancyHeader() },
      body: { bankCode, accountNumber },
    },
  );
  return requireAnswer(resolution, "refund account");
}

/**
 * "Delete my account": `POST /tenant/account/deletion` with the step-up
 * token of purpose `ACCOUNT_DELETION`. Throws `DELETION_BLOCKED`
 * (`details.blockers`) and `REFUND_ACCOUNT_NAME_MISMATCH`.
 */
export async function requestAccountDeletion(
  apiClient: GatepassApiClient,
  request: AccountDeletionRequest,
  stepUpToken: string,
): Promise<AccountDeletion> {
  const { data: accountDeletion } = await apiClient.POST(
    "/tenant/account/deletion",
    {
      params: {
        header: { ...tenancyHeader(), "X-Step-Up-Token": stepUpToken },
      },
      body: request,
    },
  );
  return requireAnswer(accountDeletion, "account deletion");
}

/** "Keep my account": `DELETE /tenant/account/deletion` during the grace period. */
export async function cancelAccountDeletion(
  apiClient: GatepassApiClient,
): Promise<void> {
  await apiClient.DELETE("/tenant/account/deletion", {
    params: { header: tenancyHeader() },
  });
}
