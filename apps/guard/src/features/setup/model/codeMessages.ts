import type { AppError } from "@gatepass/api-client";
import { copy } from "../../../i18n/en";
import {
  generalErrorMessage,
  isAppUpdateRequiredError,
} from "../../../lib/errors";

/** Words under the device-code field of 67 for a refused or failed call. */
export function enrolmentErrorMessage(error: AppError): string {
  switch (error.code) {
    case "ENROL_CODE_INVALID":
    case "ENROL_CODE_EXPIRED":
    case "VALIDATION_FAILED":
      return copy.activate.invalidOrExpired;
    case "ENROL_CODE_USED":
      return copy.activate.alreadyUsed;
    default:
      // A refused build reads as a failed call; it has its own words.
      return error.isNetworkError && !isAppUpdateRequiredError(error)
        ? copy.activate.offline
        : generalErrorMessage(error);
  }
}

/** Whether the platform refused a `CHK-` or `RST-` code itself. */
export function isGuardCodeRefused(error: AppError): boolean {
  return (
    error.code === "GUARD_CODE_INVALID" ||
    error.code === "GUARD_CODE_EXPIRED" ||
    error.fieldIssue("setupCode") !== undefined ||
    error.fieldIssue("resetCode") !== undefined
  );
}

/** Words under the setup-code field for a refused or failed call. */
export function setupCodeErrorMessage(error: AppError): string {
  return isGuardCodeRefused(error)
    ? copy.setupCode.invalidOrExpired
    : generalErrorMessage(error);
}
