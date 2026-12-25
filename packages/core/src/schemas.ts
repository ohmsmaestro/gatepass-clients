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

/** A DisCo meter number has 11 to 13 digits; the DisCo lookup is the real check. */
export const METER_NUMBER_MINIMUM_DIGITS = 11;
export const METER_NUMBER_MAXIMUM_DIGITS = 13;

/** The digits of a typed meter number, or `null` while it is too short or too long. */
export function parseMeterNumber(enteredText: string): string | null {
  const digitsOnly = enteredText.replace(/\D/g, "");
  return digitsOnly.length >= METER_NUMBER_MINIMUM_DIGITS &&
    digitsOnly.length <= METER_NUMBER_MAXIMUM_DIGITS
    ? digitsOnly
    : null;
}

/** Electricity meter number as typed (`0451 2287 9910`); outputs the digits only. */
export const meterNumberSchema = z
  .string()
  .transform((enteredMeterNumber, context) => {
    const meterNumber = parseMeterNumber(enteredMeterNumber);
    if (meterNumber === null) {
      context.addIssue({
        code: "custom",
        message: "Enter the 11 to 13 digits of the meter number",
      });
      return z.NEVER;
    }
    return meterNumber;
  });

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const EMAIL_MAXIMUM_LENGTH = 254;

/** Whether typed text reads as an email address. */
export function isEmailAddress(enteredText: string): boolean {
  const trimmedText = enteredText.trim();
  return (
    trimmedText.length <= EMAIL_MAXIMUM_LENGTH && EMAIL_PATTERN.test(trimmedText)
  );
}

/** A required email address, trimmed. */
export const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address")
  .refine(isEmailAddress, "Enter a valid email address");

/** An email address that may be left empty ("Email (for receipts, optional)"); outputs `null` when empty. */
export const optionalEmailSchema = z
  .string()
  .trim()
  .refine(
    (enteredEmail) => enteredEmail === "" || isEmailAddress(enteredEmail),
    "Enter a valid email address",
  )
  .transform((enteredEmail) => (enteredEmail === "" ? null : enteredEmail));
