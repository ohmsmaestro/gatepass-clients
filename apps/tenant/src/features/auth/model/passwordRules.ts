import type { AppError } from "@gatepass/api-client";
import {
  MOBILE_SERVER_PASSWORD_RULES,
  type MobilePasswordRule,
  PASSWORD_TOO_LONG_MESSAGE,
  PASSWORD_TOO_LONG_SERVER_RULE,
  checkMobilePassword,
} from "@gatepass/core";
import type { RuleChecklistItem, RuleState } from "@gatepass/mobile-ui";
import { z } from "zod";
import { copy } from "../../../copy/en";

/**
 * New password with its confirmation. The policy itself (length, number or
 * symbol, not the phone number) is checked rule by rule for the tick list;
 * the schema only decides whether the form may be submitted.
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
 * The words under the password field for a refused password: the platform's
 * own message, or the length limit, which has no row in the tick list.
 */
export function passwordRefusalMessage(error: AppError): string {
  return error.textListDetail("rules").includes(PASSWORD_TOO_LONG_SERVER_RULE)
    ? PASSWORD_TOO_LONG_MESSAGE
    : error.message;
}

function ruleState(
  isMet: boolean,
  isFailedOnServer: boolean,
  isEvaluated: boolean,
): RuleState {
  if (isFailedOnServer) {
    return "failed";
  }
  if (!isEvaluated) {
    return "pending";
  }
  return isMet ? "met" : "pending";
}

interface PasswordChecklistInput {
  password: string;
  confirmPassword: string;
  /** E.164 number of the account, for the "not your phone number" rule. */
  phone: string;
  /** The platform's refusal of the last submit, if any. */
  serverError: AppError | null;
}

/**
 * 05 · Reset password, step 3: "At least 8 characters", "Includes a number
 * or symbol", "Both passwords match".
 */
export function resetPasswordChecklist({
  password,
  confirmPassword,
  phone,
  serverError,
}: PasswordChecklistInput): RuleChecklistItem[] {
  const policy = checkMobilePassword(password, phone);
  const failedRules = serverFailedRules(serverError);
  const isMet = (rule: MobilePasswordRule) =>
    policy.rules.find((ruleResult) => ruleResult.rule === rule)?.isMet ?? false;
  const isEvaluated = password.length > 0;
  return [
    {
      key: "minimumLength",
      label: copy.resetPassword.ruleMinimumLength,
      state: ruleState(
        isMet("minimumLength"),
        failedRules.has("minimumLength"),
        isEvaluated,
      ),
    },
    {
      key: "numberOrSymbol",
      label: copy.resetPassword.ruleNumberOrSymbol,
      state: ruleState(
        isMet("numberOrSymbol"),
        failedRules.has("numberOrSymbol"),
        isEvaluated,
      ),
    },
    {
      key: "match",
      label: copy.resetPassword.ruleMatch,
      state: ruleState(
        password === confirmPassword,
        false,
        isEvaluated && confirmPassword.length > 0,
      ),
    },
  ];
}

/**
 * 11 · Create a password: "At least 8 characters", "A number or symbol",
 * "Doesn't use your phone number" (grey clock until evaluated, red when the
 * password contains the number).
 */
export function createPasswordChecklist({
  password,
  phone,
  serverError,
}: Omit<PasswordChecklistInput, "confirmPassword">): RuleChecklistItem[] {
  const policy = checkMobilePassword(password, phone);
  const failedRules = serverFailedRules(serverError);
  const isMet = (rule: MobilePasswordRule) =>
    policy.rules.find((ruleResult) => ruleResult.rule === rule)?.isMet ?? false;
  const isEvaluated = password.length > 0;
  return [
    {
      key: "minimumLength",
      label: copy.createPassword.ruleMinimumLength,
      state: ruleState(
        isMet("minimumLength"),
        failedRules.has("minimumLength"),
        isEvaluated,
      ),
    },
    {
      key: "numberOrSymbol",
      label: copy.createPassword.ruleNumberOrSymbol,
      state: ruleState(
        isMet("numberOrSymbol"),
        failedRules.has("numberOrSymbol"),
        isEvaluated,
      ),
    },
    {
      key: "notPhoneNumber",
      label: copy.createPassword.ruleNotPhoneNumber,
      state: ruleState(
        isMet("notPhoneNumber"),
        failedRules.has("notPhoneNumber") ||
          (isEvaluated && !isMet("notPhoneNumber")),
        isEvaluated,
      ),
    },
  ];
}
