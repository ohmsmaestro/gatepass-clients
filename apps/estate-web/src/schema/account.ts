import * as yup from "yup";
import { consolePasswordRule, workEmailRule } from "./common";

/** 203 · Settings — My account: "Profile". Phone and role are read-only. */
export const accountProfileSchema = yup.object({
  fullName: yup
    .string()
    .trim()
    .required("Enter your full name")
    .min(2, "Your name needs at least 2 characters")
    .max(80, "Keep your name to 80 characters")
    .matches(/\S\s+\S/, "Enter your first and last name"),
  email: workEmailRule,
});

/** 204 · Settings — Change password */
export const changePasswordSchema = yup.object({
  currentPassword: yup.string().required("Enter your current password"),
  newPassword: consolePasswordRule,
  confirmPassword: yup
    .string()
    .required("Confirm your new password")
    .oneOf([yup.ref("newPassword")], "Passwords don’t match."),
});

export const PROFILE_PHOTO_MAXIMUM_BYTES = 2 * 1024 * 1024;
export const PROFILE_PHOTO_TYPES = ["image/jpeg", "image/png"];
