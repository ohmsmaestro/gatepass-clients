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
 * Whether the error is the platform refusing this build of the app
 * (`426 APP_UPDATE_REQUIRED`). The API layer hands such a refusal on as a
 * call that did not get through, with the refusal as its `cause`.
 */
export function isAppUpdateRequiredError(thrownValue: unknown): boolean {
  if (!(thrownValue instanceof AppError)) {
    return false;
  }
  return (
    thrownValue.code === "APP_UPDATE_REQUIRED" ||
    thrownValue.status === 426 ||
    isAppUpdateRequiredError(thrownValue.cause)
  );
}

/**
 * The words for an error no screen handles by code. The envelope's own
 * `message` is never shown (SYSTEM_DESIGN section 15): each case maps to
 * app copy.
 */
export function generalErrorMessage(error: AppError): string {
  if (isAppUpdateRequiredError(error)) {
    return copy.common.updateRequired;
  }
  if (error.isNetworkError) {
    return copy.common.offline;
  }
  if (error.code === "RATE_LIMITED") {
    return copy.common.rateLimited;
  }
  return copy.common.somethingWentWrong;
}
