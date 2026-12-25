import * as yup from "yup";
import type { GuardRole } from "@/api/interfaces/guards";
import { nigerianPhoneRule } from "./common";

/** "Usual gate" of a security lead: no one gate, shown as "All gates". */
export const ALL_GATES_OPTION = "";

export const MAXIMUM_NAME_LENGTH = 40;
export const MAXIMUM_AGENCY_LENGTH = 120;

/** "Role" cards of 174 · Guards & gates — add guard, in the design's order. */
export const GUARD_ROLE_OPTIONS: {
  value: GuardRole;
  title: string;
  description: string;
}[] = [
  {
    value: "GUARD",
    title: "Guard",
    description: "Checks passes, handles walk-ins, raises incidents",
  },
  {
    value: "SECURITY_LEAD",
    title: "Security lead",
    description:
      "Also gets every emergency alert, closes incidents and resets guard PINs",
  },
];

export interface GuardFormValues {
  firstName: string;
  lastName: string;
  /** The national number as typed under the +234 prefix. */
  phone: string;
  usualGateId: string;
  role: GuardRole;
  /** One free-text field: a guarantor's name or an agency and its reference. */
  guarantorOrAgency: string;
}

/** Letters in any script, with the spaces, hyphens and apostrophes names carry. */
const NAME_PATTERN = /^[\p{L}][\p{L} '’-]*$/u;

const nameRule = (emptyMessage: string) =>
  yup
    .string()
    .trim()
    .required(emptyMessage)
    .max(MAXIMUM_NAME_LENGTH, `Use ${MAXIMUM_NAME_LENGTH} letters or fewer`)
    .matches(NAME_PATTERN, "Use letters only");

/**
 * 174 · Add a guard (estate PRD 6.6): names 1–40 letters, a Nigerian
 * mobile number, a usual gate unless the role is security lead, and an
 * optional guarantor or agency of up to 120 characters.
 */
export const guardSchema = yup.object({
  firstName: nameRule("Enter the first name"),
  lastName: nameRule("Enter the last name"),
  phone: nigerianPhoneRule,
  role: yup
    .string()
    .oneOf(["GUARD", "SECURITY_LEAD"])
    .required("Choose a role"),
  usualGateId: yup.string().when("role", {
    is: "GUARD",
    then: (gateRule) => gateRule.required("Choose the usual gate"),
    otherwise: (gateRule) => gateRule.optional(),
  }),
  guarantorOrAgency: yup
    .string()
    .trim()
    .max(
      MAXIMUM_AGENCY_LENGTH,
      `Use ${MAXIMUM_AGENCY_LENGTH} characters or fewer`,
    ),
});
