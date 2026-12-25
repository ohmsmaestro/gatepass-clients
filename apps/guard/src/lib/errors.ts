import { AppError } from "@gatepass/api-client";
import { copy } from "../i18n/en";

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
 * The words for an error no screen handles by code. The envelope's own
 * `message` is never shown (SYSTEM_DESIGN section 15): each case maps to
 * app copy.
 */
export function generalErrorMessage(error: AppError): string {
  if (error.isNetworkError) {
    return copy.common.offline;
  }
  if (error.code === "RATE_LIMITED") {
    return copy.common.rateLimited;
  }
  return copy.common.somethingWentWrong;
}
