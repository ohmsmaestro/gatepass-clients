import * as yup from "yup";
import { nigerianPhoneRule } from "./common";

/** 187 · Landlords — invite landlord (rules from the estate PRD 6.9). */
export const inviteLandlordSchema = yup.object({
  fullName: yup
    .string()
    .trim()
    .required("Enter their full name")
    .min(2, "The name needs at least 2 characters")
    .max(80, "Keep the name to 80 characters"),
  phone: nigerianPhoneRule.required("Enter their phone number"),
  unitIds: yup
    .array()
    .of(yup.string().required())
    .min(1, "Choose at least one unit they own")
    .required(),
  email: yup.string().trim().lowercase().email("Enter a valid email address"),
});
