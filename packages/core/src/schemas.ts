import { z } from "zod";
import {
  APP_PIN_LENGTH,
  INVITE_CODE_PATTERN,
  SIX_DIGIT_CODE_PATTERN,
  formatInviteCode,
} from "./codes";
import { parseNairaInput } from "./money";
import { checkConsolePassword, checkMobilePassword } from "./password-policy";
import { normalizeNigerianPhone } from "./phone";

/** Accepts any typed Nigerian mobile number and outputs E.164. */
export const nigerianPhoneSchema = z
  .string()
  .trim()
  .min(1, "Enter your phone number")
  .transform((enteredPhone, context) => {
    const normalizedPhone = normalizeNigerianPhone(enteredPhone);
    if (normalizedPhone === null) {
      context.addIssue({
        code: "custom",
        message: "Enter a valid Nigerian mobile number",
      });
      return z.NEVER;
    }
    return normalizedPhone;
  });

/** Six-digit one-time or gate code; spaces are ignored. */
export const sixDigitCodeSchema = z
  .string()
  .transform((enteredCode) => enteredCode.replace(/\s/g, ""))
  .pipe(z.string().regex(SIX_DIGIT_CODE_PATTERN, "Enter the 6-digit code"));

export const oneTimeCodeSchema = sixDigitCodeSchema;
export const gateCodeSchema = sixDigitCodeSchema;

/** Invite code such as `PLM-4K7Q`; case and the dash are forgiven. */
export const inviteCodeSchema = z
  .string()
  .transform((enteredCode) => formatInviteCode(enteredCode))
  .pipe(
    z
      .string()
      .regex(INVITE_CODE_PATTERN, "Enter the invite code, like PLM-4K7Q"),
  );

export const appPinSchema = z
  .string()
  .regex(
    new RegExp(`^\\d{${APP_PIN_LENGTH}}$`),
    `Enter your ${APP_PIN_LENGTH}-digit PIN`,
  );

/**
 * Mobile password policy. Pass the account phone number so the
 * "not your phone number" rule can be checked.
 */
export function mobilePasswordSchema(phone = "") {
  return z.string().superRefine((password, context) => {
    for (const rule of checkMobilePassword(password, phone).rules) {
      if (!rule.isMet) {
        context.addIssue({
          code: "custom",
          message: rule.label,
          params: { rule: rule.rule },
        });
      }
    }
  });
}

export const consolePasswordSchema = z
  .string()
  .superRefine((password, context) => {
    for (const rule of checkConsolePassword(password).rules) {
      if (!rule.isMet) {
        context.addIssue({
          code: "custom",
          message: rule.label,
          params: { rule: rule.rule },
        });
      }
    }
  });

/** Amount typed in naira; outputs integer kobo greater than zero. */
export const nairaAmountSchema = z
  .string()
  .transform((enteredAmount, context) => {
    const amountKobo = parseNairaInput(enteredAmount);
    if (amountKobo === null || amountKobo <= 0) {
      context.addIssue({ code: "custom", message: "Enter an amount" });
      return z.NEVER;
    }
    return amountKobo;
  });
