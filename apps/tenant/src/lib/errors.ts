import { AppError } from "@gatepass/api-client";
import { copy } from "../copy/en";

const SERVICE_UNAVAILABLE_STATUSES: ReadonlySet<number> = new Set([502, 503]);

/** Any thrown value as an `AppError`, so screens switch on one type. */
export function toAppError(thrownValue: unknown): AppError {
  if (__DEV__ && !(thrownValue instanceof AppError)) {
    // A thrown value that is not the platform's answer is a defect in the
    // app; a development build shows it in the Metro log.
    console.warn("Unexpected error", thrownValue);
  }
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
 * 11): offline, rate limit, service trouble, otherwise the platform's own
 * message.
 */
export function generalErrorMessage(error: AppError): string {
  if (error.isNetworkError) {
    return copy.common.offline;
  }
  if (error.code === "RATE_LIMITED") {
    return copy.common.rateLimited;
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
