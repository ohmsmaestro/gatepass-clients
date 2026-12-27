import { AppError } from "@gatepass/api-client";
import { copy } from "../copy/en";

const SERVICE_UNAVAILABLE_STATUSES: ReadonlySet<number> = new Set([502, 503]);

/** Any thrown value as an `AppError`, so screens switch on one type. */
export function toAppError(thrownValue: unknown): AppError {
  return thrownValue instanceof AppError
    ? thrownValue
    : new AppError({
        code: "UNEXPECTED_ERROR",
        message: copy.common.somethingWentWrong,
        cause: thrownValue,
      });
}

/**
 * The words for an error no screen handles by code (SYSTEM_DESIGN section
 * 14): offline, rate limit, service trouble, otherwise the platform's own
 * message.
 */
export function generalErrorMessage(error: AppError): string {
  if (error.isNetworkError) {
    return copy.common.offline;
  }
  if (error.code === "RATE_LIMITED") {
    const retryAfterSeconds = error.numberDetail("retryAfterSeconds");
    return retryAfterSeconds === undefined || retryAfterSeconds <= 0
      ? copy.common.rateLimited
      : copy.common.rateLimitedFor(retryAfterSeconds);
  }
  if (
    error.code === "SERVICE_UNAVAILABLE" ||
    (error.status !== undefined &&
      SERVICE_UNAVAILABLE_STATUSES.has(error.status))
  ) {
    return copy.common.serviceTrouble;
  }
  if (error.code === "UNEXPECTED_ERROR" || error.code === "INTERNAL_ERROR") {
    return copy.common.somethingWentWrong;
  }
  return error.message;
}
