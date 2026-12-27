import type { AppError } from "@gatepass/api-client";
import { copy } from "../copy/en";

/**
 * What a refused or failed statement export says. `emailCopy` is refused
 * with 422 when the person has no email address on file
 * (`NO_EMAIL_ADDRESS`) or mail to it bounced (`EMAIL_UNDELIVERABLE`); a
 * 404 means no statement can be made for the profile.
 */
export function statementExportErrorMessage(error: AppError): string {
  const emailCopyIssue = error.fieldIssue("emailCopy");
  if (emailCopyIssue === "NO_EMAIL_ADDRESS") {
    return copy.exports.noEmailAddress;
  }
  if (emailCopyIssue === "EMAIL_UNDELIVERABLE") {
    return copy.exports.emailUndeliverable;
  }
  if (error.isNetworkError) {
    return copy.states.offlineWrite;
  }
  if (error.status === 404 || error.code === "NOT_FOUND") {
    return copy.exports.unavailable;
  }
  return copy.exports.failed;
}

/** "Statement ready", with the emailed copy named when one was asked for. */
export function statementReadyMessage(wasEmailCopyRequested: boolean): string {
  return wasEmailCopyRequested ? copy.exports.readyAndEmailed : copy.exports.ready;
}
