import type { AppError, Schema } from "@gatepass/api-client";

type ConsentChange = Schema<"AuthConsentChange">;

/**
 * The versions of the two documents 106 offered: the landlord terms
 * (`GET /auth/legal/LANDLORD_TERMS`) and the privacy notice
 * (`GET /auth/legal/PRIVACY`). `undefined` for a document that could not
 * be read; the platform then records the version in force.
 */
export interface OfferedDocumentVersions {
  termsVersion: string | undefined;
  privacyVersion: string | undefined;
}

/**
 * The Terms and Privacy consents of `POST /auth/signup/complete`. A
 * landlord sends the version of `LANDLORD_TERMS` with the `TERMS` consent
 * (the platform checks `TERMS` per app) and the version of the privacy
 * notice with `PRIVACY`.
 */
export function signupConsents({
  termsVersion,
  privacyVersion,
}: OfferedDocumentVersions): ConsentChange[] {
  return [
    {
      type: "TERMS",
      granted: true,
      ...(termsVersion ? { version: termsVersion } : {}),
    },
    {
      type: "PRIVACY",
      granted: true,
      ...(privacyVersion ? { version: privacyVersion } : {}),
    },
  ];
}

/** `consents[0].version`, `consents[1].version`, … */
const CONSENT_VERSION_FIELD = /^consents\[\d+\]\.version$/;

/**
 * A document changed since 106 opened: `422 VALIDATION_FAILED` with
 * `details: [{ field: "consents[i].version", issue: "OUTDATED" }]`.
 */
export function isConsentVersionOutdated(error: AppError): boolean {
  return (
    error.code === "VALIDATION_FAILED" &&
    error.details.some(
      (errorDetail) =>
        typeof errorDetail.field === "string" &&
        CONSENT_VERSION_FIELD.test(errorDetail.field) &&
        errorDetail.issue === "OUTDATED",
    )
  );
}
