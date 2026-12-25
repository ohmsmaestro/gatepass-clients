import type { AppError } from "@gatepass/api-client";
import {
  MOBILE_PASSWORD_MINIMUM_LENGTH,
  MOBILE_SERVER_PASSWORD_RULES,
  type MobilePasswordRule,
  PASSWORD_TOO_LONG_MESSAGE,
  PASSWORD_TOO_LONG_SERVER_RULE,
  checkMobilePassword,
} from "@gatepass/core";
import type { RuleChecklistItem, RuleState } from "@gatepass/mobile-ui";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";

/**
 * New password with its confirmation. The policy itself is checked rule by
 * rule for the tick list; the schema only decides whether the form may be
 * submitted. `phone` is empty when the app does not know the number (sign-up
 * shows it masked, D-47): the platform then checks that rule alone.
 */
export function newPasswordFormSchema(phone: string) {
  return z
    .object({
      password: z
        .string()
        .refine((password) => checkMobilePassword(password, phone).isValid),
      confirmPassword: z.string(),
    })
    .refine((values) => values.password === values.confirmPassword, {
      path: ["confirmPassword"],
    });
}

export interface NewPasswordFormValues {
  password: string;
  confirmPassword: string;
}

/** The tick-list rows named in `PASSWORD_POLICY` `details[0].rules[]`. */
function serverFailedRules(error: AppError | null): Set<MobilePasswordRule> {
  const failedRules = new Set<MobilePasswordRule>();
  if (error === null || error.code !== "PASSWORD_POLICY") {
    return failedRules;
  }
  for (const ruleName of error.textListDetail("rules")) {
    const failedRule = MOBILE_SERVER_PASSWORD_RULES[ruleName];
    if (failedRule !== undefined) {
      failedRules.add(failedRule);
    }
  }
  return failedRules;
}

/**
 * The words under the password field for a refused password: the reuse
 * message, the length limit (which has no row in the tick list), or the
 * platform's own message.
 */
export function passwordRefusalMessage(error: AppError): string {
  if (error.code === "PASSWORD_REUSED") {
    return copy.s101.passwordReused;
  }
  return error.textListDetail("rules").includes(PASSWORD_TOO_LONG_SERVER_RULE)
    ? PASSWORD_TOO_LONG_MESSAGE
    : error.message;
}

/** Unmet rows stay neutral (grey clock); red is for a refusal by the platform. */
function ruleState(isMet: boolean, isFailedOnServer: boolean): RuleState {
  if (isFailedOnServer) {
    return "failed";
  }
  return isMet ? "met" : "pending";
}

interface PasswordChecklistInput {
  password: string;
  confirmPassword: string;
  /** E.164 number of the account when the app knows it, otherwise empty. */
  phone: string;
  /** The platform's refusal of the last submit, if any. */
  serverError: AppError | null;
}

function policyReader(password: string, phone: string) {
  const policy = checkMobilePassword(password, phone);
  return (rule: MobilePasswordRule) =>
    policy.rules.find((ruleResult) => ruleResult.rule === rule)?.isMet ?? false;
}

/**
 * 101 · Reset password, step 3: "At least 8 characters", "Includes a number
 * or symbol", "Both passwords match".
 */
export function resetPasswordChecklist({
  password,
  confirmPassword,
  phone,
  serverError,
}: PasswordChecklistInput): RuleChecklistItem[] {
  const isMet = policyReader(password, phone);
  const failedRules = serverFailedRules(serverError);
  return [
    {
      key: "minimumLength",
      label: copy.s101.ruleMinimumLength,
      state: ruleState(
        isMet("minimumLength"),
        failedRules.has("minimumLength"),
      ),
    },
    {
      key: "numberOrSymbol",
      label: copy.s101.ruleNumberOrSymbol,
      state: ruleState(
        isMet("numberOrSymbol"),
        failedRules.has("numberOrSymbol"),
      ),
    },
    {
      key: "match",
      label: copy.s101.ruleMatch,
      state: ruleState(
        password.length > 0 && password === confirmPassword,
        false,
      ),
    },
  ];
}

/**
 * 106 · Create a password: "At least 8 characters", "A number or symbol",
 * "Passwords match", "Doesn’t use your phone number". All four are
 * evaluated as the user types; the clock is only for "not yet typed".
 */
export function createPasswordChecklist({
  password,
  confirmPassword,
  phone,
  serverError,
}: PasswordChecklistInput): RuleChecklistItem[] {
  const isMet = policyReader(password, phone);
  const failedRules = serverFailedRules(serverError);
  return [
    {
      key: "minimumLength",
      label: copy.s106.ruleMinimumLength,
      state: ruleState(
        isMet("minimumLength"),
        failedRules.has("minimumLength"),
      ),
    },
    {
      key: "numberOrSymbol",
      label: copy.s106.ruleNumberOrSymbol,
      state: ruleState(
        isMet("numberOrSymbol"),
        failedRules.has("numberOrSymbol"),
      ),
    },
    {
      key: "match",
      label: copy.s106.ruleMatch,
      state: ruleState(
        password.length > 0 && password === confirmPassword,
        false,
      ),
    },
    {
      key: "notPhoneNumber",
      label: copy.s106.ruleNotPhoneNumber,
      state: ruleState(
        isMet("notPhoneNumber"),
        failedRules.has("notPhoneNumber"),
      ),
    },
  ];
}

export interface PasswordStrength {
  /** Filled segments of the meter, 0 (nothing typed) to 4. */
  level: 0 | 1 | 2 | 3 | 4;
  label: string | undefined;
}

const LONG_PASSWORD_LENGTH = 12;

/**
 * The four-segment meter of 106. One point each for: the minimum length, a
 * number or symbol, mixed letter case or both a digit and a symbol, and 12
 * characters or more. A password under the minimum length is always "Weak".
 */
export function measurePasswordStrength(password: string): PasswordStrength {
  if (password.length === 0) {
    return { level: 0, label: undefined };
  }
  const hasMinimumLength = password.length >= MOBILE_PASSWORD_MINIMUM_LENGTH;
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[\p{P}\p{S}]/u.test(password);
  const hasMixedCase = /\p{Ll}/u.test(password) && /\p{Lu}/u.test(password);
  const points = [
    hasMinimumLength,
    hasDigit || hasSymbol,
    hasMixedCase || (hasDigit && hasSymbol),
    password.length >= LONG_PASSWORD_LENGTH,
  ].filter(Boolean).length;
  if (!hasMinimumLength || points <= 1) {
    return { level: 1, label: copy.s106.strengthWeak };
  }
  if (points === 2) {
    return { level: 2, label: copy.s106.strengthFair };
  }
  if (points === 3) {
    return { level: 3, label: copy.s106.strengthStrong };
  }
  return { level: 4, label: copy.s106.strengthVeryStrong };
}
