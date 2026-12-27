/**
 * Error-code audit of the landlord app (TICKETS LND-243, third criterion):
 * every error code of SYSTEM_DESIGN section 14 is triggered against a mock
 * platform and the words the app has for it are recorded. Run from
 * apps/landlord:
 *
 *   pnpm audit:error-copy            writes docs/03-landlord-app/ERROR_COPY.md
 *   pnpm audit:error-copy --check    exits 1 when a code is not wired; writes nothing
 *   pnpm audit:error-copy --out <file.md>
 *
 * What it does, per code:
 *
 *   1. Trigger. A mock platform (an HTTP server this script starts on a
 *      free local port, the same role the contract's Prism mock plays for
 *      `APP_ENVIRONMENT=mock`) answers the app's own API client
 *      (`createGatepassApiClient`) with the error envelope of that code:
 *      its HTTP status and the `details` the contract gives it. What the
 *      client throws is the `AppError` a screen receives.
 *   2. Copy. The words are produced from that `AppError` by the app's own
 *      code: the shared fallback (`generalErrorMessage`), the pure models
 *      (`otpErrorMessage`, `passwordRefusalMessage`, `resolutionFromError`)
 *      and the entries of `shared/copy/en.ts` a screen picks for the code.
 *   3. Wiring. For words a screen picks itself, the screen's source must
 *      name both the code and that copy entry; otherwise the row is marked
 *      "not wired" and `--check` fails.
 *
 * What it is not: no screen is rendered and nothing runs on a phone. The
 * offline, slow-network and double-submit criteria of LND-243 need a
 * device and are not covered here.
 *
 * The TypeScript sources are loaded as they are (transpiled in memory with
 * the `typescript` package the app already depends on); nothing is bundled.
 */
import fs from "node:fs";
import http from "node:http";
import { createRequire, registerHooks } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const applicationRoot = path.resolve(scriptDirectory, "..");
const repositoryRoot = path.resolve(applicationRoot, "../..");
const sourceRoot = path.join(applicationRoot, "src");
const typescript = createRequire(path.join(applicationRoot, "package.json"))(
  "typescript",
);

// ---- Loading the app's TypeScript ------------------------------------

const WORKSPACE_PACKAGES = {
  "@gatepass/api-client": path.join(
    repositoryRoot,
    "packages/api-client/src/index.ts",
  ),
  "@gatepass/core": path.join(repositoryRoot, "packages/core/src/index.ts"),
};
const SOURCE_EXTENSIONS = [".ts", ".tsx", "/index.ts", "/index.tsx"];

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier in WORKSPACE_PACKAGES) {
      return {
        url: pathToFileURL(WORKSPACE_PACKAGES[specifier]).href,
        shortCircuit: true,
      };
    }
    const isRelative = specifier.startsWith(".") || specifier.startsWith("/");
    if (isRelative && context.parentURL?.startsWith("file:")) {
      const basePath = path.resolve(
        path.dirname(fileURLToPath(context.parentURL)),
        specifier,
      );
      for (const extension of SOURCE_EXTENSIONS) {
        if (fs.existsSync(basePath + extension)) {
          return {
            url: pathToFileURL(basePath + extension).href,
            shortCircuit: true,
          };
        }
      }
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith("file:") && /\.tsx?$/.test(url)) {
      const transpiled = typescript.transpileModule(
        fs.readFileSync(fileURLToPath(url), "utf8"),
        {
          compilerOptions: {
            module: typescript.ModuleKind.ESNext,
            target: typescript.ScriptTarget.ES2022,
            jsx: typescript.JsxEmit.ReactJSX,
            verbatimModuleSyntax: false,
          },
          fileName: fileURLToPath(url),
        },
      );
      return {
        format: "module",
        source: transpiled.outputText,
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const importSource = (relativePath) =>
  import(pathToFileURL(path.join(sourceRoot, relativePath)).href);

const { AppError, createGatepassApiClient } =
  await import("@gatepass/api-client");
const { formatNaira, formatTime } = await import("@gatepass/core");
const { copy } = await importSource("shared/copy/en.ts");
const { generalErrorMessage, toAppError } = await importSource(
  "shared/api/errors.ts",
);
const { KNOWN_ERROR_CODES } = await importSource(
  "shared/api/knownErrorCodes.ts",
);
const { otpErrorMessage } = await importSource(
  "features/auth/model/otpMessages.ts",
);
const { passwordRefusalMessage } = await importSource(
  "features/auth/model/passwordRules.ts",
);
const { resolutionFromError } = await importSource(
  "features/payout/model/accountResolution.ts",
);

// ---- The codes of SYSTEM_DESIGN section 14 ----------------------------

const LOCKED_UNTIL = "2026-12-27T14:30:00+01:00";

/** A copy entry a screen shows for a code, with the file that picks it. */
const shown = (copyPath, sourceFile, argumentsOf = () => []) => ({
  copyPath,
  sourceFile,
  argumentsOf,
});
/** Words that come out of a function of the app, not out of a screen's own choice. */
const computed = (label, textOf) => ({ label, textOf });

/**
 * One row per code: the answer the mock platform gives (`status`,
 * `details`, `message`), where SYSTEM_DESIGN says it appears, what the app
 * does with it, and the words. `codeSource` is the file that must name
 * the code; `silent` rows show no words by design.
 */
const ERROR_CASES = [
  {
    code: "AUTH_INVALID_CREDENTIALS",
    status: 401,
    details: [{ triesLeft: 2 }],
    message: "The details you entered are not correct.",
    where: "100, 144",
    behaviour: "Inline under the password field.",
    words: [
      shown(
        "s100.wrongPassword",
        "features/auth/components/SignInForm.tsx",
        (error) => [error.numberDetail("triesLeft")],
      ),
      shown(
        "s144.wrongCurrentPassword",
        "features/account/screens/ChangePasswordScreen.tsx",
      ),
    ],
  },
  {
    code: "AUTH_ACCOUNT_LOCKED",
    status: 429,
    details: [{ lockedUntil: LOCKED_UNTIL, retryAfterSeconds: 900 }],
    message: "Too many wrong attempts. Try again later or reset your password.",
    where: "100",
    behaviour:
      'Banner with the unlock time; the button stays off until then. "Forgot password?" stays on the screen.',
    words: [
      shown(
        "s100.accountLocked",
        "features/auth/components/SignInForm.tsx",
        (error) => [
          formatTime(new Date(error.textDetail("lockedUntil")).getTime()),
        ],
      ),
      shown(
        "s100.accountLockedNoTime",
        "features/auth/components/SignInForm.tsx",
      ),
    ],
  },
  {
    code: "AUTH_TOKEN_EXPIRED",
    status: 401,
    message: "Your session has expired.",
    where: "any",
    behaviour:
      "Silent: the API client refreshes the access token and sends the request again.",
    silent: true,
    replaysAfterRefresh: true,
    codeSource: "../../../packages/api-client/src/client.ts",
    words: [],
  },
  ...["AUTH_REFRESH_INVALID", "AUTH_REFRESH_REUSED"].map((code) => ({
    code,
    status: 401,
    message: "Sign in again.",
    where: "any",
    behaviour:
      "The saved session is wiped and the app returns to sign in with a notice.",
    endsSession: true,
    codeSource: "../../../packages/api-client/src/client.ts",
    words: [
      shown("s100.sessionExpired", "features/auth/screens/SignInScreen.tsx"),
    ],
  })),
  {
    code: "AUTH_REQUIRED",
    status: 401,
    message: "Sign in to continue.",
    where: "any",
    behaviour: "The session is over: the app returns to sign in with a notice.",
    endsSession: true,
    codeSource: "../../../packages/api-client/src/client.ts",
    words: [
      shown("s100.sessionExpired", "features/auth/screens/SignInScreen.tsx"),
    ],
  },
  {
    code: "ACCESS_DENIED",
    status: 403,
    message: "You are not allowed to do this.",
    where: "any",
    behaviour:
      "`GET /auth/me` is fetched again and the screens re-gate; a read that stays refused shows the notice.",
    codeSource: "shared/access/useAccessDeniedRecovery.ts",
    words: [shown("states.accessDenied", "shared/states/LoadFailedState.tsx")],
  },
  {
    code: "OTP_INVALID",
    status: 422,
    details: [{ triesLeft: 3 }],
    message: "That code is not correct.",
    where: "101, 105, new-device code",
    behaviour: "Red boxes with the tries left.",
    words: [
      computed(
        "otpErrorMessage (features/auth/model/otpMessages.ts)",
        (error) => otpErrorMessage(error),
      ),
    ],
  },
  {
    code: "OTP_EXPIRED",
    status: 422,
    message: "That code has expired.",
    where: "101, 105, new-device code",
    behaviour:
      'Message under the boxes; the resend link reads "Send a new code".',
    words: [
      computed(
        "otpErrorMessage (features/auth/model/otpMessages.ts)",
        (error) => otpErrorMessage(error),
      ),
      shown("otp.sendNewCode", "features/auth/components/CodeEntry.tsx"),
    ],
  },
  {
    code: "OTP_ATTEMPTS_EXCEEDED",
    status: 429,
    details: [{ retryAfterSeconds: 900 }],
    message: "Too many wrong codes. Start again.",
    where: "101, 105, new-device code",
    behaviour:
      "The flow goes back to its start with a notice (101 step 1, 105 banner, sign in).",
    words: [
      shown(
        "s101.tooManyCodes",
        "features/auth/screens/ResetPasswordScreen.tsx",
      ),
      shown(
        "s105.tooManyCodes",
        "features/registration/screens/SignupVerifyPhoneScreen.tsx",
      ),
      {
        ...shown("s100.tooManyCodes", "features/auth/screens/SignInScreen.tsx"),
        codeSource: "features/auth/screens/NewDeviceCodeScreen.tsx",
      },
    ],
  },
  {
    code: "OTP_RESEND_TOO_SOON",
    status: 429,
    details: [{ resendAt: "2026-12-27T13:05:30+01:00", retryAfterSeconds: 30 }],
    message: "Wait before asking for another code.",
    where: "101, 105, new-device code",
    behaviour: "Silent: the countdown restarts from the platform's `resendAt`.",
    silent: true,
    codeSource: "../../../packages/mobile-shell/src/auth/use-otp-challenge.ts",
    words: [],
  },
  {
    code: "PASSWORD_POLICY",
    status: 422,
    details: [{ rules: ["MIN_LENGTH", "DIGIT"] }],
    message: "Choose a stronger password.",
    where: "101, 106, 144",
    behaviour:
      "The failing rows of the tick list turn red from `details.rules[]`; a rule with no row (too long) or none named shows the message under the field.",
    codeSource: "features/auth/model/passwordRules.ts",
    words: [
      computed(
        "passwordRefusalMessage (features/auth/model/passwordRules.ts)",
        (error) => passwordRefusalMessage(error),
      ),
    ],
  },
  {
    code: "PASSWORD_REUSED",
    status: 422,
    message: "Choose a password you have not used before.",
    where: "101, 106, 144",
    behaviour: "Inline under the new password.",
    words: [
      computed(
        "passwordRefusalMessage (features/auth/model/passwordRules.ts)",
        (error) => passwordRefusalMessage(error),
      ),
      shown(
        "s144.passwordReused",
        "features/account/screens/ChangePasswordScreen.tsx",
      ),
    ],
  },
  {
    code: "RESET_TOKEN_INVALID",
    status: 422,
    message: "Start the password reset again.",
    where: "101",
    behaviour: "The wizard restarts at step 1 with a notice.",
    words: [
      shown("s101.startAgain", "features/auth/screens/ResetPasswordScreen.tsx"),
    ],
  },
  {
    code: "CONSENT_REQUIRED",
    status: 422,
    message: "Accept the terms to continue.",
    where: "106",
    behaviour: "The consent card is marked and the banner says why.",
    words: [
      shown(
        "s106.consentRequired",
        "features/registration/screens/SignupPasswordScreen.tsx",
      ),
    ],
  },
  {
    code: "INVITE_NOT_FOUND",
    status: 404,
    message: "This invite could not be found.",
    where: "103, 104",
    behaviour:
      "Full-screen notice on 103; on 104 and 106 the form says the invite is gone.",
    words: [
      shown(
        "s103.notFound",
        "features/registration/screens/InviteLandingScreen.tsx",
      ),
      shown(
        "s104.inviteGone",
        "features/registration/screens/SignupDetailsScreen.tsx",
      ),
    ],
  },
  {
    code: "INVITE_EXPIRED",
    status: 410,
    message: "This invite has expired.",
    where: "103, 104",
    behaviour:
      "Full-screen notice (it names the inviter when the preview carried one).",
    words: [
      shown(
        "s103.expiredNoName",
        "features/registration/screens/InviteLandingScreen.tsx",
      ),
      shown(
        "s104.inviteGone",
        "features/registration/screens/SignupDetailsScreen.tsx",
      ),
    ],
  },
  {
    code: "INVITE_PHONE_MISMATCH",
    status: 422,
    message: "This invite was sent to a different number.",
    where: "103, 104",
    behaviour: "Notice on 103; inline on 104 with the inviter's name.",
    words: [
      shown(
        "s103.phoneMismatch",
        "features/registration/screens/InviteLandingScreen.tsx",
      ),
      shown(
        "s104.phoneMismatch",
        "features/registration/screens/SignupDetailsScreen.tsx",
        () => ["Tunde Bakare"],
      ),
    ],
  },
  {
    code: "PHONE_IN_USE",
    status: 409,
    message: "This phone number already has an account.",
    where: "104",
    behaviour: "Dialog that leads to sign in, where the invite is accepted.",
    words: [
      shown(
        "s104.phoneInUseTitle",
        "features/registration/screens/SignupDetailsScreen.tsx",
      ),
      shown(
        "s104.phoneInUse",
        "features/registration/screens/SignupDetailsScreen.tsx",
      ),
    ],
  },
  {
    code: "PIN_INVALID",
    status: 422,
    details: [{ triesLeft: 2 }],
    message: "That PIN is not correct.",
    where: "PIN screens",
    behaviour: "Under the PIN dots, with the tries left.",
    codeSource: "../../../packages/mobile-shell/src/step-up/StepUpSheet.tsx",
    words: [
      shown(
        "pinSheet.wrongPin",
        "shared/stepUp/StepUpProvider.tsx",
        (error) => [error.numberDetail("triesLeft")],
      ),
    ],
  },
  {
    code: "PIN_LOCKED",
    status: 429,
    details: [{ retryAfterSeconds: 900 }],
    message: "PIN locked.",
    where: "PIN screens",
    behaviour: "The sheet offers the password instead.",
    codeSource: "../../../packages/mobile-shell/src/step-up/StepUpSheet.tsx",
    words: [shown("pinSheet.locked", "shared/stepUp/StepUpProvider.tsx")],
  },
  {
    code: "PIN_WEAK",
    status: 422,
    message: "Choose a PIN that is harder to guess.",
    where: "PIN screens",
    behaviour: "Under the PIN dots; the entry is cleared.",
    words: [
      shown(
        "createPin.weak",
        "features/registration/screens/CreatePinScreen.tsx",
      ),
    ],
  },
  {
    code: "STEP_UP_REQUIRED",
    status: 403,
    message: "Confirm with your PIN.",
    where: "133, 144",
    behaviour:
      "Silent: the PIN sheet opens and the request is sent once more with the new token.",
    silent: true,
    codeSource: "features/payout/components/ChangePayoutAccountCard.tsx",
    alsoNamedIn: [
      "features/account/screens/ChangePasswordScreen.tsx",
      "features/payout/screens/PayoutSetupScreen.tsx",
      "features/account/screens/YourDataScreen.tsx",
    ],
    words: [],
  },
  {
    code: "KYC_MISMATCH",
    status: 422,
    details: [{ attemptsLeft: 2 }],
    message: "The details do not match.",
    where: "107, 109",
    behaviour: "Inline notice with the attempts left; the form stays filled.",
    words: [
      shown("s107.mismatch", "features/registration/screens/KycScreen.tsx"),
      shown(
        "s107.attemptsLeft",
        "features/registration/screens/KycScreen.tsx",
        () => [2],
      ),
    ],
  },
  {
    code: "KYC_ATTEMPTS_EXCEEDED",
    status: 429,
    details: [{ retryAfterSeconds: 86400 }],
    message: "Too many attempts.",
    where: "107, 109",
    behaviour: 'Banner; "Verify" is disabled.',
    words: [
      shown(
        "s107.attemptsExceeded",
        "features/registration/screens/KycScreen.tsx",
      ),
    ],
  },
  {
    code: "KYC_PROVIDER_UNAVAILABLE",
    status: 503,
    message: "Identity checks are unavailable right now.",
    where: "107, 109",
    behaviour: "Banner with a retry; the form stays filled.",
    words: [
      shown(
        "s107.providerUnavailable",
        "features/registration/screens/KycScreen.tsx",
      ),
    ],
  },
  {
    code: "KYC_REQUIRED",
    status: 403,
    message: "Verify your identity first.",
    where: "107, 109",
    behaviour: "Silent: 109 opens 107 (identity check).",
    silent: true,
    codeSource: "features/payout/screens/PayoutSetupScreen.tsx",
    words: [],
  },
  {
    code: "ACCOUNT_NOT_FOUND",
    status: 422,
    message: "We could not find that account.",
    where: "109, 133",
    behaviour: "Status row in red under the account number; save is disabled.",
    codeSource: "features/payout/model/accountResolution.ts",
    expectedResolution: "notFound",
    words: [
      shown(
        "s109.notFound",
        "features/payout/components/AccountNameStatus.tsx",
      ),
    ],
  },
  {
    code: "ACCOUNT_NAME_MISMATCH",
    status: 422,
    details: [{ accountName: "ADEBAYO VENTURES", expectedName: "Ngozi Eze" }],
    message: "The account name does not match your verified name.",
    where: "109, 133",
    behaviour: "Status row in red with both names; save is disabled.",
    codeSource: "features/payout/screens/PayoutSetupScreen.tsx",
    alsoNamedIn: ["features/payout/components/ChangePayoutAccountCard.tsx"],
    words: [
      shown(
        "s109.mismatch",
        "features/payout/components/AccountNameStatus.tsx",
        (error) => [
          error.textDetail("accountName"),
          error.textDetail("expectedName"),
        ],
      ),
      shown(
        "s109.mismatchNoLegalName",
        "features/payout/components/AccountNameStatus.tsx",
        (error) => [error.textDetail("accountName")],
      ),
    ],
  },
  {
    code: "PAYMENTS_PROVIDER_UNAVAILABLE",
    status: 503,
    message: "The bank check is unavailable right now.",
    where: "109, 133",
    behaviour: "Retry row under the account number, not a verdict.",
    codeSource: "features/payout/model/accountResolution.ts",
    expectedResolution: "unavailable",
    words: [
      shown(
        "s109.unavailable",
        "features/payout/components/AccountNameStatus.tsx",
      ),
    ],
  },
  {
    code: "UNIT_NOT_ASSIGNED_TO_YOU",
    status: 403,
    message: "This unit is not assigned to you.",
    where: "113",
    behaviour: "Allocation notice; the unit list is fetched again.",
    words: [
      shown(
        "s113.noUnitsLeft",
        "features/portfolio/screens/AddPropertyScreen.tsx",
        () => ["Palm Estate"],
      ),
      shown(
        "s113.noUnitsLeftNoEstate",
        "features/portfolio/screens/AddPropertyScreen.tsx",
      ),
      shown(
        "states.changedWhileAway",
        "features/portfolio/screens/AddUnitScreen.tsx",
      ),
    ],
  },
  {
    code: "PROPERTY_PHOTO_LIMIT",
    status: 422,
    message: "A property can have up to 10 photos.",
    where: "113",
    behaviour: "Message above the save button.",
    words: [
      shown(
        "uploads.photoLimit",
        "features/portfolio/screens/AddPropertyScreen.tsx",
      ),
    ],
  },
  {
    code: "UNIT_TERMS_LOCKED",
    status: 409,
    message: "The rent of an occupied unit is changed with a proposal.",
    where: "116",
    behaviour: "The rent fields lock, with the proposal hint.",
    words: [
      shown("s116.termsLocked", "features/portfolio/screens/AddUnitScreen.tsx"),
    ],
  },
  {
    code: "UNIT_OCCUPIED",
    status: 409,
    message: "This unit already has a tenant.",
    where: "119",
    behaviour: "Banner; the unit list is fetched again.",
    words: [
      shown(
        "s119.unitOccupied",
        "features/tenancy/screens/InviteTenantScreen.tsx",
      ),
    ],
  },
  {
    code: "INVITE_ALREADY_WAITING",
    status: 409,
    message: "An invite is already waiting for this unit.",
    where: "119",
    behaviour: 'Banner with "See invites".',
    words: [
      shown(
        "s119.inviteAlreadyWaiting",
        "features/tenancy/screens/InviteTenantScreen.tsx",
      ),
      shown(
        "s119.seeInvites",
        "features/tenancy/screens/InviteTenantScreen.tsx",
      ),
    ],
  },
  {
    code: "INVITE_NOT_RESENDABLE",
    status: 409,
    message: "This invite can no longer be sent again.",
    where: "121",
    behaviour: "Toast; the list is fetched again.",
    words: [
      shown(
        "s121.notResendable",
        "features/tenancy/screens/TenantInvitesScreen.tsx",
      ),
      shown(
        "caretakerManage.notResendable",
        "features/team/components/CaretakerManageSheet.tsx",
      ),
    ],
  },
  {
    code: "CARETAKER_TERMS_FIXED",
    status: 403,
    message: "A caretaker invites on the unit's own terms.",
    where: "119 (caretaker)",
    behaviour: "The fields go back to the unit's terms, with a toast.",
    words: [
      shown(
        "s119.termsReset",
        "features/tenancy/screens/InviteTenantScreen.tsx",
      ),
    ],
  },
  {
    code: "PROPOSAL_ALREADY_OPEN",
    status: 409,
    message: "A proposal is already open for this tenancy.",
    where: "122, counter sheet",
    behaviour: "The form gives way to the notice of the open proposal.",
    words: [
      shown(
        "s122.alreadyOpen",
        "features/tenancy/screens/ProposeTermsScreen.tsx",
      ),
    ],
  },
  ...["PROPOSAL_NOT_OPEN", "PROPOSAL_EXPIRED"].map((code) => ({
    code,
    status: 409,
    message: "This proposal is no longer open.",
    where: "122, counter sheet",
    behaviour: "The sheet closes, the tenancy is fetched again.",
    words: [
      shown(
        "states.changedWhileAway",
        "features/tenancy/screens/UnitDetailScreen.tsx",
      ),
    ],
  })),
  {
    code: "DEDUCTIONS_EXCEED_DEPOSIT",
    status: 422,
    message: "Deductions are more than the deposit.",
    where: "124",
    behaviour: "Inline on the deposit card.",
    words: [
      shown(
        "s124.deductionsExceedDeposit",
        "features/tenancy/screens/EndTenancyScreen.tsx",
      ),
    ],
  },
  {
    code: "INVALID_STATE_TRANSITION",
    status: 409,
    message: "This can no longer be done.",
    where: "124, 118, 121",
    behaviour: "The entity is fetched again.",
    words: [
      shown(
        "states.changedWhileAway",
        "features/tenancy/screens/EndTenancyScreen.tsx",
      ),
      shown(
        "states.changedWhileAway",
        "features/tenancy/screens/UnitDetailScreen.tsx",
      ),
      shown(
        "states.changedWhileAway",
        "features/tenancy/screens/TenantInvitesScreen.tsx",
      ),
    ],
  },
  {
    code: "OFFAPP_EXCEEDS_BALANCE",
    status: 422,
    details: [{ balanceKobo: 45_000_000 }],
    message: "The amount is more than what is owed.",
    where: "130",
    behaviour:
      "Inline under the amount with the balance; balances are fetched again.",
    words: [
      shown(
        "s130.exceedsBalance",
        "features/ledger/screens/RecordPaymentScreen.tsx",
        (error) => ["Tobi", formatNaira(error.numberDetail("balanceKobo"))],
      ),
    ],
  },
  {
    code: "OFFAPP_ALREADY_ANSWERED",
    status: 409,
    message: "The tenant has already answered this record.",
    where: "130",
    behaviour: "Toast; the record is fetched again.",
    words: [
      shown(
        "s130.alreadyAnswered",
        "features/ledger/screens/RecordPaymentScreen.tsx",
      ),
    ],
  },
  {
    code: "REMINDER_PAUSED",
    status: 409,
    message: "A payment dispute is open.",
    where: "118",
    behaviour: "Message with the platform's reason after it.",
    words: [
      shown(
        "s118.remindersPaused",
        "features/tenancy/screens/UnitDetailScreen.tsx",
      ),
    ],
  },
  {
    code: "DISPUTE_NOT_AWAITING_YOU",
    status: 409,
    message: "This case is not waiting for your answer.",
    where: "131",
    behaviour: "Toast; the refetch shows the read-only state.",
    words: [
      shown(
        "states.changedWhileAway",
        "features/disputes/screens/DisputeScreen.tsx",
      ),
    ],
  },
  {
    code: "CARETAKER_IS_TENANT_OF_UNIT",
    status: 409,
    message: "This person is a tenant of one of these units.",
    where: "138",
    behaviour: "Inline under Properties.",
    words: [
      shown("s138.tenantOfUnit", "features/team/screens/CaretakersScreen.tsx"),
      shown(
        "s138.tenantOfUnit",
        "features/team/components/CaretakerManageSheet.tsx",
      ),
    ],
  },
  {
    code: "PREFERENCE_LOCKED",
    status: 409,
    message: "This notification cannot be turned off.",
    where: "143",
    behaviour: "The switch goes back, with a toast.",
    words: [
      shown(
        "s143.preferenceLocked",
        "features/notifications/screens/NotificationSettingsScreen.tsx",
      ),
    ],
  },
  {
    code: "PROFILE_FIELD_LOCKED",
    status: 409,
    message: "This detail cannot be changed here.",
    where: "140",
    behaviour: "The field goes back, with a toast.",
    words: [
      shown("s140.fieldLocked", "features/account/screens/ProfileScreen.tsx"),
    ],
  },
  {
    code: "FILE_TOO_LARGE",
    status: 413,
    message: "This file is too large.",
    where: "uploads",
    behaviour: "On the file row; no retry (the same file would fail again).",
    codeSource: "shared/uploads/useFileUploads.ts",
    words: [shown("uploads.tooLarge", "shared/uploads/UploadedFileRow.tsx")],
  },
  {
    code: "FILE_TYPE_NOT_ALLOWED",
    status: 415,
    message: "This kind of file is not accepted.",
    where: "uploads",
    behaviour: "On the file row.",
    codeSource: "shared/uploads/useFileUploads.ts",
    words: [
      shown("uploads.wrongType", "shared/uploads/UploadedFileRow.tsx"),
      shown("uploads.wrongTypePdfOnly", "shared/uploads/UploadedFileRow.tsx"),
    ],
  },
  {
    code: "VALIDATION_FAILED",
    status: 422,
    details: [
      {
        field: "phone",
        issue: "INVALID_FORMAT",
        message: "Enter a valid phone number.",
      },
    ],
    message: "Some of the details sent are not valid.",
    where: "forms",
    behaviour:
      "`details[].field` is mapped to the form's fields (the platform's message for the field, else the form's own); a field the form does not have falls to the form-level banner.",
    codeSource: "features/tenancy/screens/InviteTenantScreen.tsx",
    alsoNamedIn: [
      "features/portfolio/screens/AddPropertyScreen.tsx",
      "features/portfolio/screens/AddUnitScreen.tsx",
      "features/team/screens/CaretakersScreen.tsx",
    ],
    words: [
      computed('AppError.fieldMessage("phone")', (error) =>
        error.fieldMessage("phone"),
      ),
      shown(
        "s119.fieldInvalid",
        "features/tenancy/screens/InviteTenantScreen.tsx",
      ),
    ],
  },
  {
    code: "CONFLICT_STALE_VERSION",
    status: 409,
    message: "This was changed by someone else.",
    where: "edits (113 edit, 116, 138)",
    behaviour: "The entity is fetched again and the form keeps what was typed.",
    words: [
      shown(
        "states.staleVersion",
        "features/portfolio/screens/AddPropertyScreen.tsx",
      ),
      shown(
        "states.staleVersion",
        "features/portfolio/screens/AddUnitScreen.tsx",
      ),
      shown(
        "states.staleVersion",
        "features/team/components/CaretakerManageSheet.tsx",
      ),
      shown(
        "states.staleVersion",
        "features/reminders/screens/RemindersScreen.tsx",
      ),
    ],
  },
  {
    code: "IDEMPOTENCY_KEY_REUSED",
    status: 409,
    message: "This request was already sent with different details.",
    where: "invites, off-app",
    behaviour:
      "Silent first: a new key and one resend. A second refusal falls to the general message.",
    silent: true,
    codeSource: "features/tenancy/screens/InviteTenantScreen.tsx",
    alsoNamedIn: [
      "features/ledger/screens/RecordPaymentScreen.tsx",
      "features/tenancy/screens/UnitDetailScreen.tsx",
      "features/account/screens/SupportChatScreen.tsx",
    ],
    words: [],
  },
  {
    code: "RATE_LIMITED",
    status: 429,
    details: [{ retryAfterSeconds: 45 }],
    message: "Too many requests.",
    where: "any",
    behaviour:
      "Toast or banner with the wait from `retryAfterSeconds`; the form keeps what was typed.",
    codeSource: "shared/api/errors.ts",
    words: [
      computed("generalErrorMessage (shared/api/errors.ts)", (error) =>
        generalErrorMessage(error),
      ),
    ],
  },
  {
    code: "SERVICE_UNAVAILABLE",
    status: 503,
    message: "Service unavailable.",
    where: "any",
    behaviour:
      "Reads keep the saved data with a retry row; writes keep the form and show the message.",
    codeSource: "shared/api/errors.ts",
    words: [
      computed("generalErrorMessage (shared/api/errors.ts)", (error) =>
        generalErrorMessage(error),
      ),
      shown("states.refreshFailed", "shared/states/StaleDataBanner.tsx"),
    ],
  },
  {
    code: "INTERNAL_ERROR",
    status: 500,
    message: "Unexpected server error.",
    where: "any (5xx)",
    behaviour:
      'As above; a read with nothing saved shows "Something went wrong" with the trace id.',
    codeSource: "shared/api/errors.ts",
    words: [
      computed("generalErrorMessage (shared/api/errors.ts)", (error) =>
        generalErrorMessage(error),
      ),
      shown("states.errorTitle", "shared/states/LoadFailedState.tsx"),
      shown(
        "states.reference",
        "shared/states/LoadFailedState.tsx",
        (error) => [error.traceId],
      ),
    ],
  },
  {
    code: "NETWORK_OFFLINE",
    status: null,
    message: "(no answer: the mock platform is not reachable)",
    where: "any (network)",
    behaviour:
      "Reads show saved data under the offline banner; writes are disabled with the notice.",
    isTransportFailure: true,
    codeSource: "../../../packages/api-client/src/app-error.ts",
    words: [
      computed("generalErrorMessage (shared/api/errors.ts)", (error) =>
        generalErrorMessage(error),
      ),
      shown("states.offlineStale", "shared/states/StaleDataBanner.tsx", () => [
        "Today, 2:14 pm",
      ]),
      shown(
        "states.offlineWriteHelper",
        "shared/states/OfflineWriteNotice.tsx",
      ),
      shown(
        "states.offlineNothingSavedTitle",
        "shared/states/LoadFailedState.tsx",
      ),
    ],
  },
  {
    code: "NOT_FOUND",
    status: 404,
    message: "Not found.",
    where: "detail screens",
    behaviour: "Notice in place of the content; back returns to the list.",
    words: [shown("states.notFound", "shared/states/LoadFailedState.tsx")],
  },
  {
    code: "SOMETHING_NEW_FROM_THE_PLATFORM",
    status: 409,
    message:
      "A message the platform wrote for a code this build does not know.",
    where: "unknown codes",
    behaviour:
      "The platform's own message is shown and the error is reported with its `traceId`.",
    isUnknownCode: true,
    codeSource: "shared/api/errorReporting.ts",
    words: [
      computed("generalErrorMessage (shared/api/errors.ts)", (error) =>
        generalErrorMessage(error),
      ),
    ],
  },
];

// ---- The mock platform -------------------------------------------------

const MOCK_ERROR_HEADER = "x-mock-error";
const casesByCode = new Map(
  ERROR_CASES.map((errorCase) => [errorCase.code, errorCase]),
);
/** How often each code was asked for: an expired token is refused once only. */
const requestCounts = new Map();

const mockPlatform = http.createServer((request, response) => {
  const code = request.headers[MOCK_ERROR_HEADER];
  const errorCase = casesByCode.get(code);
  const requestCount = (requestCounts.get(code) ?? 0) + 1;
  requestCounts.set(code, requestCount);
  const answer = (status, body) => {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  };
  if (errorCase === undefined) {
    answer(200, {});
    return;
  }
  if (errorCase.replaysAfterRefresh && requestCount > 1) {
    answer(200, { replayed: true });
    return;
  }
  if (errorCase.endsSession && errorCase.code !== "AUTH_REQUIRED") {
    // The request itself is refused for an expired token; the refresh then fails with the code.
    answer(
      401,
      envelope("AUTH_TOKEN_EXPIRED", "Your session has expired.", []),
    );
    return;
  }
  answer(
    errorCase.status,
    envelope(errorCase.code, errorCase.message, errorCase.details ?? []),
  );
});

function envelope(code, message, details) {
  return {
    error: { code, message, details, traceId: "4f1c2a9b7d3e6058" },
  };
}

await new Promise((resolve) => mockPlatform.listen(0, "127.0.0.1", resolve));
const mockUrl = `http://127.0.0.1:${mockPlatform.address().port}/api/v1`;

/** Triggers one code through the app's API client; what a screen would catch. */
async function trigger(errorCase) {
  let hasSessionEnded = false;
  const apiClient = createGatepassApiClient({
    baseUrl: errorCase.isTransportFailure
      ? "http://127.0.0.1:9/api/v1"
      : mockUrl,
    getAccessToken: () => "mock-access-token",
    refreshAccessToken: async () => {
      if (errorCase.endsSession) {
        // What the app's own refresh does on a refused refresh token: no new token.
        return null;
      }
      return "mock-access-token-2";
    },
    onSessionExpired: () => {
      hasSessionEnded = true;
    },
    getDefaultHeaders: () => ({
      "X-Client": "landlord-app",
      [MOCK_ERROR_HEADER]: errorCase.code,
    }),
    requestTimeoutMilliseconds: 4_000,
  });
  try {
    const { data } = await apiClient.GET("/auth/me");
    return { error: null, data, hasSessionEnded };
  } catch (thrownValue) {
    return { error: toAppError(thrownValue), data: null, hasSessionEnded };
  }
}

// ---- Recording ----------------------------------------------------------

const sourceCache = new Map();
function sourceOf(relativePath) {
  if (!sourceCache.has(relativePath)) {
    const filePath = path.resolve(sourceRoot, relativePath);
    sourceCache.set(
      relativePath,
      fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : null,
    );
  }
  return sourceCache.get(relativePath);
}
const namesCode = (relativePath, code) =>
  sourceOf(relativePath)?.includes(`"${code}"`) === true;

function copyEntry(copyPath) {
  return copyPath
    .split(".")
    .reduce(
      (entry, name) =>
        entry !== null && typeof entry === "object" ? entry[name] : undefined,
      copy,
    );
}

const problems = [];
const rows = [];

for (const errorCase of ERROR_CASES) {
  const outcome = await trigger(errorCase);
  const error = outcome.error;
  const notes = [];

  // What reached the caller.
  let reached;
  if (errorCase.replaysAfterRefresh) {
    reached =
      error === null && outcome.data?.replayed === true
        ? "nothing: the request was sent again after a refresh and answered 200"
        : "NOT REPLAYED";
    if (reached === "NOT REPLAYED") {
      problems.push(`${errorCase.code}: the client did not refresh and replay`);
    }
  } else if (error === null) {
    reached = "NO ERROR THROWN";
    problems.push(
      `${errorCase.code}: the mock answer did not become an AppError`,
    );
  } else {
    const expectedCode =
      errorCase.endsSession && errorCase.code !== "AUTH_REQUIRED"
        ? "AUTH_TOKEN_EXPIRED"
        : errorCase.code;
    reached = `\`AppError\` ${error.code}${error.status === undefined ? "" : ` (${error.status})`}`;
    if (!errorCase.isTransportFailure && error.code !== expectedCode) {
      problems.push(`${errorCase.code}: the client threw ${error.code}`);
    }
    if (errorCase.isTransportFailure && !error.isNetworkError) {
      problems.push(
        `${errorCase.code}: not seen as a network failure (${error.code})`,
      );
    }
  }
  if (errorCase.endsSession) {
    notes.push(
      outcome.hasSessionEnded
        ? "`onSessionExpired` was called"
        : "`onSessionExpired` WAS NOT CALLED",
    );
    if (!outcome.hasSessionEnded) {
      problems.push(`${errorCase.code}: the session was not ended`);
    }
  }
  if (errorCase.expectedResolution && error !== null) {
    const resolution = resolutionFromError(error).kind;
    notes.push(`\`resolutionFromError\` → \`${resolution}\``);
    if (resolution !== errorCase.expectedResolution) {
      problems.push(`${errorCase.code}: resolution ${resolution}`);
    }
  }
  if (!errorCase.isTransportFailure && !errorCase.isUnknownCode) {
    if (!KNOWN_ERROR_CODES.has(errorCase.code)) {
      problems.push(`${errorCase.code}: missing from KNOWN_ERROR_CODES`);
      notes.push("NOT in `KNOWN_ERROR_CODES` (would be reported as unknown)");
    }
  }
  if (errorCase.isUnknownCode && KNOWN_ERROR_CODES.has(errorCase.code)) {
    problems.push(`${errorCase.code}: expected to be unknown`);
  }

  // The file that must name the code.
  const codeSources = [
    ...(errorCase.codeSource ? [errorCase.codeSource] : []),
    ...(errorCase.alsoNamedIn ?? []),
  ];
  for (const codeSource of codeSources) {
    if (
      !errorCase.isTransportFailure &&
      !errorCase.isUnknownCode &&
      errorCase.code !== "INTERNAL_ERROR" &&
      !namesCode(codeSource, errorCase.code)
    ) {
      problems.push(`${errorCase.code}: not named in ${codeSource}`);
      notes.push(`NOT WIRED: \`${codeSource}\` does not name the code`);
    }
  }

  // The words.
  const wordLines = [];
  const subject =
    error ??
    new AppError({
      code: errorCase.code,
      status: errorCase.status ?? undefined,
      message: errorCase.message,
      details: errorCase.details ?? [],
    });
  // A session-ending code reaches the screen as its notice, and the models
  // below read the code itself, so they are given the code's own error.
  const errorForWords =
    subject.code === errorCase.code || errorCase.isTransportFailure
      ? subject
      : new AppError({
          code: errorCase.code,
          status: errorCase.status ?? undefined,
          message: errorCase.message,
          details: errorCase.details ?? [],
        });
  for (const word of errorCase.words) {
    if ("textOf" in word) {
      const text = word.textOf(errorForWords);
      if (typeof text !== "string" || text.length === 0) {
        problems.push(`${errorCase.code}: ${word.label} gave no words`);
        wordLines.push(`NO WORDS from ${word.label}`);
      } else {
        wordLines.push(`“${text}” — ${word.label}`);
      }
      continue;
    }
    const entry = copyEntry(word.copyPath);
    const text =
      typeof entry === "function"
        ? entry(...word.argumentsOf(errorForWords))
        : entry;
    const copySource = sourceOf(word.sourceFile);
    const usesCopy = copySource?.includes(`copy.${word.copyPath}`) === true;
    // A screen that picks the words itself must also name the code, unless
    // the row says the code is handled elsewhere (`codeSource`).
    const codeFile = word.codeSource ?? errorCase.codeSource ?? word.sourceFile;
    const isCodeNamed =
      errorCase.isTransportFailure ||
      errorCase.isUnknownCode ||
      errorCase.code === "INTERNAL_ERROR" ||
      errorCase.code === "SERVICE_UNAVAILABLE" ||
      namesCode(codeFile, errorCase.code);
    if (typeof text !== "string" || text.length === 0) {
      problems.push(`${errorCase.code}: copy.${word.copyPath} does not exist`);
      wordLines.push(`MISSING copy.${word.copyPath}`);
    } else if (!usesCopy || !isCodeNamed) {
      problems.push(
        `${errorCase.code}: copy.${word.copyPath} is not wired in ${word.sourceFile}`,
      );
      wordLines.push(
        `“${text}” — NOT WIRED: \`copy.${word.copyPath}\` in \`${word.sourceFile}\``,
      );
    } else {
      wordLines.push(
        `“${text}” — \`copy.${word.copyPath}\` in \`${path.basename(word.sourceFile)}\``,
      );
    }
  }
  if (errorCase.silent && wordLines.length === 0) {
    wordLines.push("(none: handled without words)");
  }

  rows.push({
    code: errorCase.code,
    status: errorCase.status,
    details: errorCase.details,
    where: errorCase.where,
    behaviour: errorCase.behaviour,
    reached,
    notes,
    wordLines,
    fallback:
      error === null || errorCase.silent
        ? null
        : generalErrorMessage(errorForWords),
  });
}

mockPlatform.close();

// ---- The report ---------------------------------------------------------

const cell = (text) =>
  String(text).replaceAll("|", "\\|").replaceAll("\n", " ");
const reportLines = [
  "# Landlord app · error copy",
  "",
  "<!-- Generated by gatepass-clients/apps/landlord/scripts/error-copy-audit.mjs. Do not edit by hand: run `pnpm audit:error-copy` in apps/landlord. -->",
  "",
  "Every error code of [SYSTEM_DESIGN section 14](./SYSTEM_DESIGN.md#14-error-handling), triggered against a mock platform through the app's own API client, with the words the app has for it (TICKETS LND-243, third criterion).",
  "",
  "**How it was produced.** `pnpm audit:error-copy` (in `gatepass-clients/apps/landlord`) starts a mock platform on a local port, has it answer `createGatepassApiClient` with the error envelope of each code (status and `details` as the contract gives them), and records what the client throws and the words the app's code produces from it: the shared fallback `generalErrorMessage`, the pure models, and the entries of `shared/copy/en.ts`. For words a screen picks itself, the script checks that the screen's source names both the code and the copy entry (\"wired\").",
  "",
  "**What it does not show.** No screen was rendered and nothing ran on a phone, so layout, focus and announcements are not covered; nor are the offline, slow-network and double-submit criteria of LND-243. Example values (names, amounts, times) come from the mock answer.",
  "",
  `**Result.** ${rows.length} cases (the ${rows.length - 3} codes of section 14, a 5xx, a network failure and an unknown code); ${problems.length === 0 ? "every one is wired" : `${problems.length} problem(s), listed at the end`}.`,
  "",
  "| Code | Mock answer | Where | What the app does | Words shown | General message (when no screen handles the code) |",
  "|---|---|---|---|---|---|",
  ...rows.map((row) =>
    [
      "",
      `\`${row.code}\``,
      cell(
        `${row.status ?? "no answer"}${row.details ? ` · \`${JSON.stringify(row.details)}\`` : ""}<br>${row.reached}`,
      ),
      cell(row.where),
      cell([row.behaviour, ...row.notes].join("<br>")),
      cell(row.wordLines.join("<br>")),
      cell(row.fallback === null ? "—" : `“${row.fallback}”`),
      "",
    ]
      .join(" | ")
      .trim(),
  ),
  "",
  "## Differences from SYSTEM_DESIGN section 14",
  "",
  "- `RATE_LIMITED`: the words carry the wait from `retryAfterSeconds`; buttons are not disabled for that time (the person may try again and is told again).",
  '- `AUTH_ACCOUNT_LOCKED`: the banner gives the unlock time; "Forgot password?" is the link already on the screen, not a button inside the banner.',
  "- `AUTH_REQUIRED` ends the session like a refused refresh token (the API client treats it as the session being over); `ACCESS_DENIED` alone refetches `GET /auth/me`.",
  "- `IDEMPOTENCY_KEY_REUSED` is retried once with a new key and reported only if the second try fails too.",
  "",
  "## Problems",
  "",
  ...(problems.length === 0
    ? ["None."]
    : problems.map((problem) => `- ${problem}`)),
  "",
];

const commandArguments = process.argv.slice(2);
const isCheckOnly = commandArguments.includes("--check");
const outArgumentPosition = commandArguments.indexOf("--out");
const reportPath =
  outArgumentPosition >= 0
    ? path.resolve(commandArguments[outArgumentPosition + 1])
    : path.resolve(repositoryRoot, "../docs/03-landlord-app/ERROR_COPY.md");

console.log(`${rows.length} cases triggered; ${problems.length} problem(s).`);
for (const problem of problems) {
  console.log(`  - ${problem}`);
}
if (!isCheckOnly) {
  fs.writeFileSync(reportPath, reportLines.join("\n"));
  console.log(`written: ${reportPath}`);
}
process.exit(problems.length === 0 ? 0 : 1);
