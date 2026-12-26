import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The money requests as plain functions over the typed client; the hooks
 * wrap them with the query cache. Each acts in the active home
 * (`X-Tenancy-Id`) and throws `AppError` when the platform refuses.
 * Nothing here is ever optimistic: money moves only on the platform's
 * answer.
 */
export type Bills = Schema<"TenantBills">;
export type BillCharge = Bills["charges"][number];
export type RentOptions = Schema<"TenantRentOptions">;
export type RentOption = RentOptions["options"][number];
export type MethodOption = RentOptions["methods"][number];
export type CreatePaymentRequest = Schema<"TenantCreatePaymentRequest">;
export type PaymentIntent = Schema<"TenantPaymentIntent">;
export type PaymentHistoryPage = Schema<"TenantPaymentHistoryResponse">;
export type PaymentHistoryItem = PaymentHistoryPage["items"][number];
export type PaymentHistoryKind = "RENT" | "SERVICE_CHARGE" | "ELECTRICITY";
export type Receipt = Schema<"TenantReceipt">;
export type ExportJob = Schema<"TenantExportJob">;
export type StatementExportRequest = Schema<"TenantStatementExportRequest">;
export type UssdBank = Schema<"TenantBank">;
export type CreatePowerPurchaseRequest =
  Schema<"TenantCreatePowerPurchaseRequest">;
export type PowerPurchaseStarted = Schema<"TenantPowerPurchaseStarted">;

/** The bills hub (34): `GET /tenant/bills`. */
export async function fetchBills(apiClient: GatepassApiClient): Promise<Bills> {
  const { data: bills } = await apiClient.GET("/tenant/bills", {
    params: { header: tenancyHeader() },
  });
  if (!bills) {
    throw new Error("The bills answer was empty.");
  }
  return bills;
}

/**
 * The checkout (35): plans, service charge, methods and payee: `GET
 * /tenant/rent`. With `amountKobo` (what is about to be paid, before the
 * method's fee) the platform judges the methods against that amount: a
 * wallet that does not cover it comes back off with `reasonCode`
 * `WALLET_INSUFFICIENT`.
 */
export async function fetchRentOptions(
  apiClient: GatepassApiClient,
  amountKobo?: number,
): Promise<RentOptions> {
  const { data: rentOptions } = await apiClient.GET("/tenant/rent", {
    params: {
      header: tenancyHeader(),
      ...(amountKobo === undefined ? {} : { query: { amountKobo } }),
    },
  });
  if (!rentOptions) {
    throw new Error("The rent answer was empty.");
  }
  return rentOptions;
}

/** Banks whose customers can pay by USSD: `GET /tenant/banks?ussd=true`. */
export async function fetchUssdBanks(
  apiClient: GatepassApiClient,
): Promise<UssdBank[]> {
  const { data: banks } = await apiClient.GET("/tenant/banks", {
    params: { header: tenancyHeader(), query: { ussd: true } },
  });
  return banks ?? [];
}

/**
 * The PIN before a wallet or USSD payment: `POST /auth/pin/verify` with
 * purpose `PAYMENT`. The single-use token is handed to the payment call
 * and never stored. Throws `PIN_INVALID` (with `triesLeft`) and
 * `PIN_LOCKED`.
 */
export async function verifyPaymentPin(
  apiClient: GatepassApiClient,
  pin: string,
): Promise<string> {
  const { data: stepUp } = await apiClient.POST("/auth/pin/verify", {
    body: { pin, purpose: "PAYMENT" },
  });
  if (!stepUp) {
    throw new Error("The PIN answer was empty.");
  }
  return stepUp.stepUpToken;
}

interface PaymentSubmission {
  /** One key per checkout, so a double tap or a retry pays once. */
  idempotencyKey: string;
  /** Required for wallet and USSD. */
  stepUpToken?: string;
}

/**
 * Starts a payment: `POST /tenant/payments`. Throws `CHARGE_NOT_PAYABLE`,
 * `PAYMENT_METHOD_UNAVAILABLE`, `WALLET_INSUFFICIENT` and
 * `STEP_UP_REQUIRED`.
 */
/** The header the platform answers with its trace id of the request. */
const TRACE_ID_HEADER = "X-Trace-Id";

/**
 * The platform's trace id of the latest call about a payment, for the
 * "Get help" draft (TEN-175): support finds the server trace by it. The
 * call that started the payment is kept in preference to later reads.
 * Memory only.
 */
const paymentTraceIds = new Map<string, { traceId: string; isOfStart: boolean }>();

function notePaymentTrace(
  intentId: string,
  response: Response,
  isOfStart: boolean,
): void {
  const traceId = response.headers.get(TRACE_ID_HEADER);
  if (
    traceId !== null &&
    (isOfStart || paymentTraceIds.get(intentId)?.isOfStart !== true)
  ) {
    paymentTraceIds.set(intentId, { traceId, isOfStart });
  }
}

/** The trace id to quote to support for a payment, when the phone has one. */
export function traceIdOfPayment(intentId: string): string | undefined {
  return paymentTraceIds.get(intentId)?.traceId;
}

export async function createPayment(
  apiClient: GatepassApiClient,
  request: CreatePaymentRequest,
  { idempotencyKey, stepUpToken }: PaymentSubmission,
): Promise<PaymentIntent> {
  const { data: intent, response } = await apiClient.POST("/tenant/payments", {
    params: {
      header: {
        ...tenancyHeader(),
        "Idempotency-Key": idempotencyKey,
        ...(stepUpToken === undefined ? {} : { "X-Step-Up-Token": stepUpToken }),
      },
    },
    body: request,
  });
  if (!intent) {
    throw new Error("The payment answer was empty.");
  }
  notePaymentTrace(intent.id, response, true);
  return intent;
}

/**
 * Starts an electricity purchase and its payment:
 * `POST /tenant/power/purchases`. Throws `VENDING_UNAVAILABLE`,
 * `POWER_AMOUNT_OUT_OF_RANGE`, `WALLET_INSUFFICIENT` and
 * `STEP_UP_REQUIRED`.
 */
export async function createPowerPurchase(
  apiClient: GatepassApiClient,
  request: CreatePowerPurchaseRequest,
  { idempotencyKey, stepUpToken }: PaymentSubmission,
): Promise<PowerPurchaseStarted> {
  const { data: started, response } = await apiClient.POST("/tenant/power/purchases", {
    params: {
      header: {
        ...tenancyHeader(),
        "Idempotency-Key": idempotencyKey,
        ...(stepUpToken === undefined ? {} : { "X-Step-Up-Token": stepUpToken }),
      },
    },
    body: request,
  });
  if (!started) {
    throw new Error("The purchase answer was empty.");
  }
  notePaymentTrace(started.intent.id, response, true);
  return started;
}

/** The payment being watched: `GET /tenant/payments/{id}`. */
export async function fetchPayment(
  apiClient: GatepassApiClient,
  intentId: string,
): Promise<PaymentIntent> {
  const { data: intent, response } = await apiClient.GET(
    "/tenant/payments/{id}",
    { params: { header: tenancyHeader(), path: { id: intentId } } },
  );
  if (!intent) {
    throw new Error("The payment answer was empty.");
  }
  notePaymentTrace(intent.id, response, false);
  return intent;
}

/** "I've sent the money": asks the bank now: `POST /tenant/payments/{id}/check`. */
export async function checkPayment(
  apiClient: GatepassApiClient,
  intentId: string,
): Promise<PaymentIntent> {
  const { data: intent } = await apiClient.POST("/tenant/payments/{id}/check", {
    params: { header: tenancyHeader(), path: { id: intentId } },
  });
  if (!intent) {
    throw new Error("The payment answer was empty.");
  }
  return intent;
}

/**
 * "Use another method": `POST /tenant/payments/{id}/cancel`. Throws
 * `PAYMENT_NOT_CANCELLABLE` when the money is already on its way.
 */
export async function cancelPayment(
  apiClient: GatepassApiClient,
  intentId: string,
): Promise<PaymentIntent> {
  const { data: intent } = await apiClient.POST(
    "/tenant/payments/{id}/cancel",
    { params: { header: tenancyHeader(), path: { id: intentId } } },
  );
  if (!intent) {
    throw new Error("The payment answer was empty.");
  }
  return intent;
}

/** One page of the history (40): `GET /tenant/payment-history`. */
export async function fetchPaymentHistory(
  apiClient: GatepassApiClient,
  kind: PaymentHistoryKind | undefined,
  cursor: string | undefined,
): Promise<PaymentHistoryPage> {
  const { data: page } = await apiClient.GET("/tenant/payment-history", {
    params: {
      header: tenancyHeader(),
      query: {
        ...(kind === undefined ? {} : { kind }),
        ...(cursor === undefined ? {} : { cursor }),
        limit: 25,
      },
    },
  });
  if (!page) {
    throw new Error("The payment history answer was empty.");
  }
  return page;
}

/** One receipt (38, 41): `GET /tenant/receipts/{reference}`. */
export async function fetchReceipt(
  apiClient: GatepassApiClient,
  reference: string,
): Promise<Receipt> {
  const { data: receipt } = await apiClient.GET(
    "/tenant/receipts/{reference}",
    { params: { header: tenancyHeader(), path: { reference } } },
  );
  if (!receipt) {
    throw new Error("The receipt answer was empty.");
  }
  return receipt;
}

/** A short-lived link to a stored file (the receipt PDF): `GET /tenant/files/{id}`. */
export async function fetchFileUrl(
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

/** "Export": `POST /tenant/statements/export`; the file is prepared in the background. */
export async function requestStatementExport(
  apiClient: GatepassApiClient,
  request: StatementExportRequest,
): Promise<string> {
  const { data: started } = await apiClient.POST("/tenant/statements/export", {
    params: { header: tenancyHeader() },
    body: request,
  });
  if (!started) {
    throw new Error("The export answer was empty.");
  }
  return started.id;
}

/** The export being prepared: `GET /tenant/exports/{id}`. */
export async function fetchExportJob(
  apiClient: GatepassApiClient,
  exportId: string,
): Promise<ExportJob> {
  const { data: exportJob } = await apiClient.GET("/tenant/exports/{id}", {
    params: { header: tenancyHeader(), path: { id: exportId } },
  });
  if (!exportJob) {
    throw new Error("The export answer was empty.");
  }
  return exportJob;
}

/** The wallet with its balance in kobo: `GET /tenant/wallet`. */
export async function fetchWallet(
  apiClient: GatepassApiClient,
): Promise<Schema<"TenantWallet">> {
  const { data: wallet } = await apiClient.GET("/tenant/wallet", {
    params: { header: tenancyHeader() },
  });
  if (!wallet) {
    throw new Error("The wallet answer was empty.");
  }
  return wallet;
}
