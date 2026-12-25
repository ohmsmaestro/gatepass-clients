import { normalizeNigerianPhone } from "./phone";

/**
 * Password rules. Each rule is checked separately so the screens can draw
 * the tick list the design shows under the password field.
 */
export interface PasswordRuleResult<RuleKey extends string> {
  rule: RuleKey;
  label: string;
  isMet: boolean;
}

export interface PasswordPolicyResult<RuleKey extends string> {
  isValid: boolean;
  rules: PasswordRuleResult<RuleKey>[];
}

export const MOBILE_PASSWORD_MINIMUM_LENGTH = 8;
export const CONSOLE_PASSWORD_MINIMUM_LENGTH = 10;

export type MobilePasswordRule =
  "minimumLength" | "numberOrSymbol" | "notPhoneNumber";

export type ConsolePasswordRule = "minimumLength" | "number" | "mixedCase";

/**
 * Rule names the platform lists in `PASSWORD_POLICY` `details[0].rules[]`
 * (contract: `auth-public.yaml`), mapped to the tick-list row they fail.
 */
export const MOBILE_SERVER_PASSWORD_RULES: Readonly<
  Record<string, MobilePasswordRule>
> = {
  MIN_LENGTH_8: "minimumLength",
  NUMBER_OR_SYMBOL: "numberOrSymbol",
  NOT_PHONE_NUMBER: "notPhoneNumber",
};

export const CONSOLE_SERVER_PASSWORD_RULES: Readonly<
  Record<string, ConsolePasswordRule>
> = {
  MIN_LENGTH_10: "minimumLength",
  NUMBER: "number",
  UPPER_CASE: "mixedCase",
  LOWER_CASE: "mixedCase",
};

/** The one platform rule with no row in a tick list: longer than 72 characters. */
export const PASSWORD_TOO_LONG_SERVER_RULE = "MAX_LENGTH_72";
export const PASSWORD_TOO_LONG_MESSAGE = "Use 72 characters or fewer.";

function summarize<RuleKey extends string>(
  rules: PasswordRuleResult<RuleKey>[],
): PasswordPolicyResult<RuleKey> {
  return { isValid: rules.every((rule) => rule.isMet), rules };
}

function containsPhoneNumber(password: string, phone: string): boolean {
  const normalizedPhone = normalizeNigerianPhone(phone);
  const passwordDigits = password.replace(/\D/g, "");
  if (normalizedPhone === null || passwordDigits.length === 0) {
    return false;
  }
  const nationalNumber = normalizedPhone.slice("+234".length);
  return passwordDigits.includes(nationalNumber);
}

/**
 * Tenant, landlord and guard-facing accounts: at least 8 characters, a
 * number or symbol, and not the account's phone number.
 */
export function checkMobilePassword(
  password: string,
  phone = "",
): PasswordPolicyResult<MobilePasswordRule> {
  return summarize<MobilePasswordRule>([
    {
      rule: "minimumLength",
      label: `At least ${MOBILE_PASSWORD_MINIMUM_LENGTH} characters`,
      isMet: password.length >= MOBILE_PASSWORD_MINIMUM_LENGTH,
    },
    {
      rule: "numberOrSymbol",
      label: "A number or symbol",
      isMet: /[\d\p{P}\p{S}]/u.test(password),
    },
    {
      rule: "notPhoneNumber",
      label: "Doesn't use your phone number",
      isMet: password.length > 0 && !containsPhoneNumber(password, phone),
    },
  ]);
}

/** Estate console staff: at least 10 characters, a number, upper and lower case. */
export function checkConsolePassword(
  password: string,
): PasswordPolicyResult<ConsolePasswordRule> {
  return summarize<ConsolePasswordRule>([
    {
      rule: "minimumLength",
      label: `At least ${CONSOLE_PASSWORD_MINIMUM_LENGTH} characters`,
      isMet: password.length >= CONSOLE_PASSWORD_MINIMUM_LENGTH,
    },
    {
      rule: "number",
      label: "A number",
      isMet: /\d/.test(password),
    },
    {
      rule: "mixedCase",
      label: "Upper-case and lower-case letters",
      isMet: /\p{Lu}/u.test(password) && /\p{Ll}/u.test(password),
    },
  ]);
}
