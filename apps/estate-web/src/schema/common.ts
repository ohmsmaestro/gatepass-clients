import { checkConsolePassword, isNigerianPhone } from "@gatepass/core";
import * as yup from "yup";

/** Shared field rules. The rules themselves live in `@gatepass/core`. */
export const workEmailRule = yup
  .string()
  .trim()
  .lowercase()
  .email("Enter a valid email address")
  .required("Enter your work email");

export const nigerianPhoneRule = yup
  .string()
  .required("Enter a phone number")
  .test("nigerian-phone", "Enter a valid Nigerian mobile number", (phone) =>
    isNigerianPhone(phone ?? ""),
  );

/** Console password policy: 10+ characters, a number, upper and lower case. */
export const consolePasswordRule = yup
  .string()
  .required("Enter a password")
  .test("console-password-policy", function validatePassword(password) {
    const failedRule = checkConsolePassword(password ?? "").rules.find(
      (rule) => !rule.isMet,
    );
    return failedRule
      ? this.createError({
          message: `Your password needs: ${failedRule.label.toLowerCase()}`,
        })
      : true;
  });
