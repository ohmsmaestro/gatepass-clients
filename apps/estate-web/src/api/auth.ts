import clientRequest from "./client";
import { handleRequest } from "./client/request";
import {
  IS_DESIGN_PREVIEW,
  designPreviewError,
  designPreviewResponse,
} from "./design-preview";
import type {
  ConsoleForgotPasswordRequest,
  ConsoleLink,
  ConsoleLinkPasswordRequest,
  ConsoleLinkPasswordResponse,
  ConsoleLinkRequest,
  ConsoleLoginRequest,
  ConsoleLoginResponse,
  CurrentSession,
  LegalDocument,
  LegalDocumentRequest,
  LegalDocumentType,
  OtpResendRequest,
  OtpResendResponse,
  OtpVerifyRequest,
  OtpVerifyResponse,
  ConsoleArea,
  ConsoleRole,
} from "@/api/interfaces/auth";

const NOT_ESTATE_SCOPED = { isEstateScoped: false };

/** The artboards' sample user and estate, used only in design preview. */
const DESIGN_PREVIEW_EMAIL = "funmi@palmestate.ng";
const DESIGN_PREVIEW_ESTATE_NAME = "Palm Estate";
const DESIGN_PREVIEW_CHALLENGE_ID = "00000000-0000-4000-8000-0000000000c1";
const DESIGN_PREVIEW_PHONE_MASKED = "+234 809 ••• 2200";
const DESIGN_PREVIEW_RESEND_SECONDS = 60;

/**
 * Design preview only: `localStorage["gp.designPreviewRole"]` names another
 * console role (`SECURITY_LEAD`, `ACCOUNTS`, `FRONT_DESK`), so the
 * read-only and hidden states of each role can be opened without a backend.
 */
const DESIGN_PREVIEW_ROLE_STORAGE_KEY = "gp.designPreviewRole";

const DESIGN_PREVIEW_ROLE_AREAS: Record<ConsoleRole, ConsoleArea[]> = {
  ESTATE_MANAGER: ["GATES", "GUARDS", "PEOPLE", "MONEY", "SETTINGS"],
  SECURITY_LEAD: ["GATES", "GUARDS"],
  ACCOUNTS: ["MONEY"],
  FRONT_DESK: ["GATES", "PEOPLE"],
};

function designPreviewRole(): ConsoleRole {
  const storedRole = IS_DESIGN_PREVIEW
    ? localStorage.getItem(DESIGN_PREVIEW_ROLE_STORAGE_KEY)
    : null;
  return storedRole !== null && storedRole in DESIGN_PREVIEW_ROLE_AREAS
    ? (storedRole as ConsoleRole)
    : "ESTATE_MANAGER";
}

const DESIGN_PREVIEW_ROLE = designPreviewRole();
const DESIGN_PREVIEW_PASSWORD_AGE_DAYS = 92;

export const DESIGN_PREVIEW_SESSION: CurrentSession = {
  user: {
    id: "00000000-0000-4000-8000-000000000001",
    firstName: "Funmi",
    lastName: "Adeyemi",
    email: DESIGN_PREVIEW_EMAIL,
    phone: "+2348091142200",
    phoneMasked: "+234 809 ••• 2200",
    guardDisplayName: "Funmi",
    // "Changed 3 months ago" on 203 · Settings — My account.
    passwordChangedAt: new Date(
      Date.now() - DESIGN_PREVIEW_PASSWORD_AGE_DAYS * 24 * 60 * 60 * 1000,
    ).toISOString(),
  },
  pinSet: false,
  memberships: {
    tenancies: [],
    householdOf: [],
    landlordProfiles: [],
    caretakerOf: [],
    estates: [
      {
        estateId: "00000000-0000-4000-8000-0000000000e1",
        name: DESIGN_PREVIEW_ESTATE_NAME,
        role: DESIGN_PREVIEW_ROLE,
        areas: DESIGN_PREVIEW_ROLE_AREAS[DESIGN_PREVIEW_ROLE],
        status: "ACTIVE",
        locality: "Lekki Phase 1",
      },
    ],
  },
  pendingConsents: [],
};

function designPreviewResendAt(): string {
  return new Date(
    Date.now() + DESIGN_PREVIEW_RESEND_SECONDS * 1000,
  ).toISOString();
}

function isDesignPreviewResetLink(token: string): boolean {
  return (
    token.includes("reset") ||
    window.location.pathname.startsWith("/reset-password/")
  );
}

/**
 * Design preview: a link token names its sample, so each link state can be
 * opened by URL (`/welcome/invite`, `/reset-password/expired`).
 */
function designPreviewLink(token: string) {
  if (token.includes("expired")) {
    return designPreviewError<ConsoleLink>({
      message: "This link has expired.",
      status: 410,
      code: "LINK_EXPIRED",
    });
  }
  if (token.includes("used")) {
    return designPreviewError<ConsoleLink>({
      message: "This link was already used.",
      status: 410,
      code: "LINK_USED",
    });
  }
  const purpose = isDesignPreviewResetLink(token)
    ? "RESET"
    : token.includes("invite")
      ? "INVITE"
      : "ESTATE_APPROVED";
  return designPreviewResponse<ConsoleLink>({
    purpose,
    email: DESIGN_PREVIEW_EMAIL,
    estateName: purpose === "RESET" ? null : DESIGN_PREVIEW_ESTATE_NAME,
    valid: true,
    firstName: DESIGN_PREVIEW_SESSION.user.firstName,
    estateLocality: purpose === "RESET" ? null : "Lekki Phase 1",
    approvedAt: purpose === "ESTATE_APPROVED" ? "2026-12-24T09:00:00Z" : null,
    role:
      purpose === "RESET"
        ? null
        : purpose === "INVITE"
          ? "SECURITY_LEAD"
          : "ESTATE_MANAGER",
  });
}

/**
 * `200` with the session on a trusted computer, `202` with a challenge on
 * a new one. The design preview always takes the second step, as the
 * artboards do (150 → 151).
 */
function consoleLoginApi(loginRequest: ConsoleLoginRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse<ConsoleLoginResponse>({
      challengeId: DESIGN_PREVIEW_CHALLENGE_ID,
      destinationMasked: DESIGN_PREVIEW_PHONE_MASKED,
      resendAt: designPreviewResendAt(),
    });
  }
  return handleRequest<ConsoleLoginResponse>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).post(
      "auth/console/login",
      loginRequest,
    ),
  );
}

function verifyOtpApi(verifyRequest: OtpVerifyRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse<OtpVerifyResponse>({
      user: DESIGN_PREVIEW_SESSION.user,
      memberships: DESIGN_PREVIEW_SESSION.memberships,
    });
  }
  return handleRequest<OtpVerifyResponse>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).post("auth/otp/verify", verifyRequest),
  );
}

/** Sends the code again by SMS, or reads it out in a call (`VOICE`). */
function resendOtpApi(resendRequest: OtpResendRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse<OtpResendResponse>({
      resendAt: designPreviewResendAt(),
    });
  }
  return handleRequest<OtpResendResponse>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).post("auth/otp/resend", resendRequest),
  );
}

function getCurrentSessionApi() {
  if (IS_DESIGN_PREVIEW) {
    // A copy, so a profile saved in the preview shows after a refresh.
    return designPreviewResponse<CurrentSession>({ ...DESIGN_PREVIEW_SESSION });
  }
  return handleRequest<CurrentSession>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).get("auth/me"),
  );
}

/** Ends the session and clears the trust on this computer. */
function logoutApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse<void>(undefined);
  }
  return handleRequest<void>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).post("auth/logout"),
  );
}

/** Answers `202` whether or not the email belongs to an account. */
function consoleForgotPasswordApi(
  forgotPasswordRequest: ConsoleForgotPasswordRequest,
) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse<void>(undefined);
  }
  return handleRequest<void>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).post(
      "auth/console/password/forgot",
      forgotPasswordRequest,
    ),
  );
}

function checkConsoleLinkApi({ token }: ConsoleLinkRequest) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewLink(token);
  }
  return handleRequest<ConsoleLink>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).get(
      `auth/console/links/${encodeURIComponent(token)}`,
    ),
  );
}

/**
 * Sets the password from a reset, team-invite or estate-approval link.
 * Approval and invite links sign the user in (`signedIn` is true and the
 * session cookies are set); a reset link does not.
 */
function setPasswordFromLinkApi({
  token,
  newPassword,
}: ConsoleLinkPasswordRequest) {
  if (IS_DESIGN_PREVIEW) {
    const isResetLink = isDesignPreviewResetLink(token);
    return designPreviewResponse<ConsoleLinkPasswordResponse>({
      signedIn: !isResetLink,
      otherSessionsSignedOut: isResetLink,
      otherSessionsSignedOutCount: isResetLink ? 2 : 0,
    });
  }
  return handleRequest<ConsoleLinkPasswordResponse>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).post(
      `auth/console/links/${encodeURIComponent(token)}/password`,
      { newPassword },
    ),
  );
}

/**
 * Design preview: stand-in texts, so the legal pages show every kind of
 * block the platform's Markdown uses. The real texts come from the platform.
 */
const DESIGN_PREVIEW_LEGAL_DOCUMENTS: Partial<
  Record<LegalDocumentType, LegalDocument>
> = {
  ESTATE_TERMS: {
    type: "ESTATE_TERMS",
    version: "2026-09",
    title: "Estate terms",
    bodyMd:
      "## 1. Running your estate on Gatepass\n\nSample text for the design preview. The estate decides who works on the console and what each role can see.\n\n## 2. What the estate agrees to\n\n- Keep the list of gates, guards and units up to date.\n- Invite only landlords who own a unit in the estate.\n- Tell Gatepass when a gate phone is **lost or stolen**.\n\n## 3. Where data is kept\n\nData is stored in Nigeria under the NDPA 2023.",
    effectiveAt: "2026-09-01T00:00:00Z",
  },
  PRIVACY: {
    type: "PRIVACY",
    version: "2026-09",
    title: "Privacy policy",
    bodyMd:
      "## 1. What we collect\n\nSample text for the design preview.\n\n## 2. How long we keep it\n\nGate photos are kept for 30 days.",
    effectiveAt: "2026-09-01T00:00:00Z",
  },
};

/** The current version of a legal document; needs no session. */
function getLegalDocumentApi({ type }: LegalDocumentRequest) {
  if (IS_DESIGN_PREVIEW) {
    const sampleDocument = DESIGN_PREVIEW_LEGAL_DOCUMENTS[type];
    return sampleDocument
      ? designPreviewResponse(sampleDocument)
      : designPreviewError<LegalDocument>({
          message: "We can’t find that document.",
          status: 404,
          code: "NOT_FOUND",
        });
  }
  return handleRequest<LegalDocument>(() =>
    clientRequest({}, NOT_ESTATE_SCOPED).get(
      `auth/legal/${encodeURIComponent(type)}`,
    ),
  );
}

export {
  getLegalDocumentApi,
  consoleLoginApi,
  verifyOtpApi,
  resendOtpApi,
  getCurrentSessionApi,
  logoutApi,
  consoleForgotPasswordApi,
  checkConsoleLinkApi,
  setPasswordFromLinkApi,
};
