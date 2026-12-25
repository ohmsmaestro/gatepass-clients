import type { AppError } from "@gatepass/api-client";
import type { RuleChecklistItem } from "@gatepass/mobile-ui";
import { z } from "zod";
import { createPasswordChecklist, newPasswordFormSchema } from "../../auth";

export interface ChangePasswordFormValues {
  currentPassword: string;
  password: string;
  confirmPassword: string;
}

/**
 * 144: the current password must be filled; the new one must pass the
 * password policy and be typed twice. `phone` is the account's number
 * (E.164) for the "not your phone number" rule, or empty when unknown.
 */
export function changePasswordFormSchema(phone: string) {
  return newPasswordFormSchema(phone).and(
    z.object({ currentPassword: z.string().min(1) }),
  );
}

interface ChangePasswordChecklistInput {
  password: string;
  confirmPassword: string;
  phone: string;
  /** The platform's refusal of the last submit, if any. */
  serverError: AppError | null;
}

const PHONE_NUMBER_RULE_KEY = "notPhoneNumber";

/**
 * The tick list of 144: "At least 8 characters", "A number or symbol",
 * "Passwords match". The design draws no row for the phone-number rule, so
 * that row ("Doesn’t use your phone number") only appears while a typed
 * password breaks it or the platform refused it; otherwise the button would
 * stay disabled with every drawn row ticked.
 */
export function changePasswordChecklist({
  password,
  confirmPassword,
  phone,
  serverError,
}: ChangePasswordChecklistInput): RuleChecklistItem[] {
  return createPasswordChecklist({
    password,
    confirmPassword,
    phone,
    serverError,
  }).filter(
    (rule) =>
      rule.key !== PHONE_NUMBER_RULE_KEY ||
      rule.state === "failed" ||
      (password.length > 0 && rule.state !== "met"),
  );
}

/** Whether the platform refused the new password itself. */
export function isNewPasswordRefusal(error: AppError | null): boolean {
  return error?.code === "PASSWORD_POLICY" || error?.code === "PASSWORD_REUSED";
}
