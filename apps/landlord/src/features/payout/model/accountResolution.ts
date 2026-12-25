import type { AppError } from "@gatepass/api-client";

/**
 * The status row under the account number on 109. `idle` until a bank is
 * chosen and ten digits are typed.
 */
export type AccountResolution =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "match"; accountName: string }
  | { kind: "mismatch"; accountName: string }
  | { kind: "notFound" }
  /** The payments provider is down: a retry row, not a verdict. */
  | { kind: "unavailable" }
  | { kind: "failed"; error: AppError };

export function resolutionFromError(error: AppError): AccountResolution {
  if (error.code === "ACCOUNT_NOT_FOUND") {
    return { kind: "notFound" };
  }
  if (error.code === "PAYMENTS_PROVIDER_UNAVAILABLE") {
    return { kind: "unavailable" };
  }
  return { kind: "failed", error };
}
