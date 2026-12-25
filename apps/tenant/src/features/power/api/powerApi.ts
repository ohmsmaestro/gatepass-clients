import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The electricity requests as plain functions over the typed client; the
 * hooks wrap them with the query cache. Each acts in the active home
 * (`X-Tenancy-Id`) and throws `AppError` when the platform refuses.
 * Buying (`POST /tenant/power/purchases`) starts a payment and lives with
 * the payment requests (features/payments).
 */
export type Meter = Schema<"TenantMeter">;
export type MeterValidation = Schema<"TenantMeterValidation">;
export type ValidateMeterRequest = Schema<"TenantValidateMeterRequest">;
export type CreateMeterRequest = Schema<"TenantCreateMeterRequest">;
export type PowerQuote = Schema<"TenantPowerQuoteList">["quotes"][number];
export type PowerPurchase = Schema<"TenantPowerPurchase">;
export type Disco = Meter["disco"];
export type MeterType = Meter["type"];

/** The saved meters of the home: `GET /tenant/meters`. */
export async function fetchMeters(
  apiClient: GatepassApiClient,
): Promise<Meter[]> {
  const { data: meters } = await apiClient.GET("/tenant/meters", {
    params: { header: tenancyHeader() },
  });
  return meters ?? [];
}

/**
 * Looks the meter up with the DisCo: `POST /tenant/meters/validate`.
 * Throws `METER_NOT_FOUND` and `VENDING_UNAVAILABLE`.
 */
export async function validateMeter(
  apiClient: GatepassApiClient,
  request: ValidateMeterRequest,
): Promise<MeterValidation> {
  const { data: validation } = await apiClient.POST("/tenant/meters/validate", {
    params: { header: tenancyHeader() },
    body: request,
  });
  if (!validation) {
    throw new Error("The meter check answer was empty.");
  }
  return validation;
}

/**
 * "Save meter": `POST /tenant/meters` with the `Idempotency-Key` of this
 * submission, so a retry never saves the meter twice.
 */
export async function createMeter(
  apiClient: GatepassApiClient,
  request: CreateMeterRequest,
  idempotencyKey: string,
): Promise<Meter> {
  const { data: meter } = await apiClient.POST("/tenant/meters", {
    params: {
      header: { ...tenancyHeader(), "Idempotency-Key": idempotencyKey },
    },
    body: request,
  });
  if (!meter) {
    throw new Error("The meter answer was empty.");
  }
  return meter;
}

/**
 * Fee and estimated units of several amounts in one call:
 * `GET /tenant/power/quote?meterId&amountsKobo=…` (the preset tiles).
 * Throws `VENDING_UNAVAILABLE` and `POWER_AMOUNT_OUT_OF_RANGE`.
 */
export async function fetchPowerQuotes(
  apiClient: GatepassApiClient,
  meterId: string,
  amountsKobo: readonly number[],
): Promise<PowerQuote[]> {
  const { data: answer } = await apiClient.GET("/tenant/power/quote", {
    params: {
      header: tenancyHeader(),
      query: { meterId, amountsKobo: amountsKobo.join(",") },
    },
  });
  if (!answer) {
    throw new Error("The quote answer was empty.");
  }
  if ("quotes" in answer) {
    return answer.quotes;
  }
  // A platform that answers the single form: it quoted the first amount.
  const [firstAmountKobo] = amountsKobo;
  return firstAmountKobo === undefined
    ? []
    : [{ amountKobo: firstAmountKobo, ...answer }];
}

/** The newest electricity purchases with their tokens: `GET /tenant/power/purchases`. */
export async function fetchPowerPurchases(
  apiClient: GatepassApiClient,
): Promise<PowerPurchase[]> {
  const { data: page } = await apiClient.GET("/tenant/power/purchases", {
    params: { header: tenancyHeader(), query: { limit: 25 } },
  });
  return page?.items ?? [];
}

/** One purchase with its attempt, token and reference: `GET /tenant/power/purchases/{id}`. */
export async function fetchPowerPurchase(
  apiClient: GatepassApiClient,
  purchaseId: string,
): Promise<PowerPurchase> {
  const { data: purchase } = await apiClient.GET(
    "/tenant/power/purchases/{id}",
    { params: { header: tenancyHeader(), path: { id: purchaseId } } },
  );
  if (!purchase) {
    throw new Error("The purchase answer was empty.");
  }
  return purchase;
}
