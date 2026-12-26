import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The dispute and landlord-recorded-payment requests as plain functions
 * over the typed client; the hooks wrap them with the query cache. Each
 * acts in the active home (`X-Tenancy-Id`) and throws `AppError` when the
 * platform refuses.
 */
export type OffAppPayment = Schema<"TenantOffAppPayment">;
export type OffAppPaymentAnswer = Schema<"TenantOffAppPaymentAnswer">;
export type RejectOffAppPaymentRequest =
  Schema<"TenantRejectOffAppPaymentRequest">;
export type CreateDisputeRequest = Schema<"TenantCreateDisputeRequest">;
export type DisputeCreated = Schema<"TenantDisputeCreated">;
export type DisputeSummary = Schema<"TenantDisputeSummary">;
export type Dispute = Schema<"TenantDispute">;
export type RentOptions = Schema<"TenantRentOptions">;

function requireAnswer<Answer>(
  answer: Answer | undefined,
  requestName: string,
): Answer {
  if (answer === undefined || answer === null) {
    throw new Error(`The ${requestName} answer was empty.`);
  }
  return answer;
}

/**
 * Payments the landlord recorded that still wait for the tenant's answer:
 * `GET /tenant/off-app-payments?status=AWAITING_TENANT`.
 */
export async function fetchOffAppPaymentsAwaiting(
  apiClient: GatepassApiClient,
): Promise<OffAppPayment[]> {
  const { data: offAppPayments } = await apiClient.GET(
    "/tenant/off-app-payments",
    {
      params: {
        header: tenancyHeader(),
        query: { status: "AWAITING_TENANT" },
      },
    },
  );
  return requireAnswer(offAppPayments, "recorded payments");
}

/** One landlord-recorded payment (44): `GET /tenant/off-app-payments/{id}`. */
export async function fetchOffAppPayment(
  apiClient: GatepassApiClient,
  offAppPaymentId: string,
): Promise<OffAppPayment> {
  const { data: offAppPayment } = await apiClient.GET(
    "/tenant/off-app-payments/{id}",
    { params: { header: tenancyHeader(), path: { id: offAppPaymentId } } },
  );
  return requireAnswer(offAppPayment, "recorded payment");
}

/**
 * "Yes, I paid this": `POST /tenant/off-app-payments/{id}/confirm`.
 * Throws `OFFAPP_ALREADY_ANSWERED`.
 */
export async function confirmOffAppPayment(
  apiClient: GatepassApiClient,
  offAppPaymentId: string,
): Promise<OffAppPaymentAnswer> {
  const { data: answer } = await apiClient.POST(
    "/tenant/off-app-payments/{id}/confirm",
    {
      params: { header: tenancyHeader(), path: { id: offAppPaymentId } },
      body: {},
    },
  );
  return requireAnswer(answer, "confirm recorded payment");
}

/**
 * "No, that's not right", sent from the report form (42):
 * `POST /tenant/off-app-payments/{id}/reject`. The answer carries the case
 * the platform opened. Throws `OFFAPP_ALREADY_ANSWERED`.
 */
export async function rejectOffAppPayment(
  apiClient: GatepassApiClient,
  offAppPaymentId: string,
  request: RejectOffAppPaymentRequest,
): Promise<OffAppPaymentAnswer> {
  const { data: answer } = await apiClient.POST(
    "/tenant/off-app-payments/{id}/reject",
    {
      params: { header: tenancyHeader(), path: { id: offAppPaymentId } },
      body: request,
    },
  );
  return requireAnswer(answer, "reject recorded payment");
}

/**
 * "Send report" on a payment (42): `POST /tenant/disputes` with the
 * `Idempotency-Key` of this form's submission, so a retry never opens a
 * second case. Throws `DISPUTE_ALREADY_OPEN`.
 */
export async function createDispute(
  apiClient: GatepassApiClient,
  request: CreateDisputeRequest,
  idempotencyKey: string,
): Promise<DisputeCreated> {
  // The contract does not list the header on this operation; the platform
  // reads it on every create, so it is sent all the same.
  const submissionHeader = {
    ...tenancyHeader(),
    "Idempotency-Key": idempotencyKey,
  };
  const { data: disputeCreated } = await apiClient.POST("/tenant/disputes", {
    params: { header: submissionHeader },
    body: request,
  });
  return requireAnswer(disputeCreated, "create dispute");
}

/**
 * The open case about a payment, when there is one: read from
 * `GET /tenant/disputes` (first page) and matched on the payment id the
 * report was sent with. Only used when a `DISPUTE_ALREADY_OPEN` answer
 * came without its `disputeId` detail.
 */
export async function findDisputeForSubject(
  apiClient: GatepassApiClient,
  subjectId: string,
): Promise<DisputeSummary | undefined> {
  const { data: disputePage } = await apiClient.GET("/tenant/disputes", {
    params: { header: tenancyHeader(), query: { limit: 50 } },
  });
  const disputes = requireAnswer(disputePage, "disputes").items;
  const isAboutReceipt = (dispute: DisputeSummary) =>
    dispute.subjectId === subjectId;
  return (
    disputes.find(
      (dispute) =>
        isAboutReceipt(dispute) &&
        dispute.status !== "RESOLVED" &&
        dispute.status !== "CLOSED",
    ) ?? disputes.find(isAboutReceipt)
  );
}

/** One case (43): `GET /tenant/disputes/{id}`. */
export async function fetchDispute(
  apiClient: GatepassApiClient,
  disputeId: string,
): Promise<Dispute> {
  const { data: dispute } = await apiClient.GET("/tenant/disputes/{id}", {
    params: { header: tenancyHeader(), path: { id: disputeId } },
  });
  return requireAnswer(dispute, "dispute");
}

/** "Withdraw report": `POST /tenant/disputes/{id}/withdraw`. */
export async function withdrawDispute(
  apiClient: GatepassApiClient,
  disputeId: string,
): Promise<Dispute> {
  const { data: dispute } = await apiClient.POST(
    "/tenant/disputes/{id}/withdraw",
    { params: { header: tenancyHeader(), path: { id: disputeId } } },
  );
  return requireAnswer(dispute, "withdraw dispute");
}

/** A short-lived address of a stored file: `GET /tenant/files/{id}`. */
export async function fetchFileUrl(
  apiClient: GatepassApiClient,
  fileId: string,
): Promise<string> {
  const { data: download } = await apiClient.GET("/tenant/files/{id}", {
    params: { header: tenancyHeader(), path: { id: fileId } },
  });
  return requireAnswer(download, "file").url;
}

/**
 * What is due on the rent after a confirmed payment (45):
 * `GET /tenant/rent`.
 */
export async function fetchRentOptions(
  apiClient: GatepassApiClient,
): Promise<RentOptions> {
  const { data: rentOptions } = await apiClient.GET("/tenant/rent", {
    params: { header: tenancyHeader() },
  });
  return requireAnswer(rentOptions, "rent options");
}
