import type { Schema } from "@gatepass/api-client";

export type ConsoleLoginRequest = Schema<"AuthConsoleLoginRequest">;
export type ConsoleLoginChallenge = Schema<"AuthConsoleLoginChallenge">;
export type OtpVerifyRequest = Schema<"AuthOtpVerifyRequest">;
export type OtpVerifyResponse = Schema<"AuthOtpVerifyResponse">;
export type OtpResendRequest = Schema<"AuthOtpResendRequest">;
export type OtpResendResponse = Schema<"AuthOtpResendResponse">;
export type OtpResendChannel = OtpResendRequest["channel"];

/** `GET /auth/me`: the only source of the user's role and areas. */
export type CurrentSession = Schema<"AuthMe">;
export type ConsoleSession = Schema<"AuthConsoleSession">;
export type CurrentUser = Schema<"AuthUser">;
export type EstateMembership = Schema<"AuthMembershipEstate">;
export type ConsoleRole = EstateMembership["role"];
export type ConsoleArea = EstateMembership["areas"][number];

/**
 * `POST /auth/console/login` answers `200` with the session when the
 * computer is trusted (the tokens travel in httpOnly cookies), or `202`
 * with a challenge when a code was sent to the user's phone.
 */
export type ConsoleLoginResponse = ConsoleSession | ConsoleLoginChallenge;

export type ConsoleForgotPasswordRequest =
  Schema<"AuthConsolePasswordForgotRequest">;

/** What an emailed reset, team-invite or estate-approval link is for. */
export type ConsoleLink = Schema<"AuthConsoleLink">;
export type ConsoleLinkPurpose = ConsoleLink["purpose"];

export interface ConsoleLinkRequest {
  /** Opaque token from the emailed link. */
  token: string;
}

export interface ConsoleLinkPasswordRequest extends Schema<"AuthConsoleLinkPasswordRequest"> {
  /** Path parameter; not part of the request body. */
  token: string;
}

export type ConsoleLinkPasswordResponse =
  Schema<"AuthConsoleLinkPasswordResponse">;

/** `GET /auth/legal/{type}`: the current version of a legal document. */
export type LegalDocument = Schema<"AuthLegalDocument">;
export type LegalDocumentType = Schema<"AuthLegalDocumentType">;

export interface LegalDocumentRequest {
  type: LegalDocumentType;
}
