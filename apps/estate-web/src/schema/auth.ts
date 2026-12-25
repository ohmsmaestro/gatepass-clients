import * as yup from "yup";
import { consolePasswordRule, workEmailRule } from "./common";

export const ONE_TIME_CODE_LENGTH = 6;

/** 150 · Sign in */
export const signInSchema = yup.object({
  email: workEmailRule,
  password: yup.string().required("Enter your password"),
  rememberMe: yup.boolean().required(),
});

/** 151 · Confirm it's you */
export const confirmDeviceSchema = yup.object({
  code: yup
    .string()
    .required("Enter the 6-digit code")
    .matches(
      new RegExp(`^\\d{${ONE_TIME_CODE_LENGTH}}$`),
      "Enter the 6-digit code",
    ),
  trustDevice: yup.boolean().required(),
});

/** 152 · Reset password */
export const forgotPasswordSchema = yup.object({
  email: workEmailRule,
});

/** 154 · New password */
export const newPasswordSchema = yup.object({
  newPassword: consolePasswordRule,
  confirmPassword: yup
    .string()
    .required("Confirm your new password")
    .oneOf([yup.ref("newPassword")], "Passwords don’t match."),
});

/** 158 · Set your password: one field, no confirmation. */
export const welcomePasswordSchema = yup.object({
  password: consolePasswordRule,
});

/** Kept for 204 · Settings — Change password. */
export const setPasswordSchema = yup.object({
  newPassword: consolePasswordRule,
  confirmPassword: yup
    .string()
    .required("Confirm your new password")
    .oneOf([yup.ref("newPassword")], "Passwords must match"),
});
