import * as yup from "yup";
import type { RequesterRole } from "@/api/interfaces/public";
import { nigerianPhoneRule, workEmailRule } from "./common";

/** "Your role" options; the values are the contract's `PublicRequesterRole`. */
export const REQUESTER_ROLE_OPTIONS: { value: RequesterRole; label: string }[] =
  [
    { value: "ESTATE_MANAGER", label: "Estate manager" },
    { value: "ASSOCIATION_OFFICER", label: "Residents’ association officer" },
    { value: "FACILITY_MANAGER", label: "Facility manager" },
    { value: "SECURITY_LEAD", label: "Security lead" },
    { value: "ACCOUNTS", label: "Accounts" },
    { value: "OTHER", label: "Other" },
  ];

const MAXIMUM_UNITS = 5000;
/** "RC 1849302", "RC-1482291" or "RC1849302". */
const RC_NUMBER_PATTERN = /^RC[\s-]?\d{4,8}$/i;

/** 156 · Register your estate (rules from the estate PRD section 6.2). */
export const estateRequestSchema = yup.object({
  estateName: yup
    .string()
    .trim()
    .required("Enter the estate name")
    .min(2, "The estate name needs at least 2 characters")
    .max(80, "Keep the estate name to 80 characters"),
  units: yup
    .number()
    .typeError("Enter the number of units")
    .required("Enter the number of units")
    .integer("Enter a whole number of units")
    .min(1, "An estate needs at least 1 unit")
    .max(MAXIMUM_UNITS, "Enter 5,000 units or fewer"),
  address: yup
    .string()
    .trim()
    .required("Enter the estate address")
    .min(5, "The address needs at least 5 characters")
    .max(200, "Keep the address to 200 characters"),
  associationName: yup
    .string()
    .trim()
    .required("Enter the residents’ association")
    .min(2, "The association name needs at least 2 characters")
    .max(120, "Keep the association name to 120 characters"),
  rcNumber: yup.string().trim().matches(RC_NUMBER_PATTERN, {
    message: "Enter the number as RC and 4 to 8 digits, like RC 1849302",
    excludeEmptyString: true,
  }),
  requesterName: yup
    .string()
    .trim()
    .required("Enter your name")
    .min(2, "Your name needs at least 2 characters")
    .max(80, "Keep your name to 80 characters"),
  requesterRole: yup
    .string()
    .required("Choose your role")
    .oneOf(
      REQUESTER_ROLE_OPTIONS.map((roleOption) => roleOption.value),
      "Choose your role",
    ),
  workEmail: workEmailRule,
  phone: nigerianPhoneRule,
});
