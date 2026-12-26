import * as yup from "yup";
import type { GateTraffic } from "@/api/interfaces/settings";

/** "RC 1849302", "RC-1482291" or "RC1849302". */
const RC_NUMBER_PATTERN = /^RC[\s-]?\d{4,8}$/i;

/** 199 · Settings — Estate & gates: "Estate profile" (rules from the estate PRD 6.2). */
export const estateProfileSchema = yup.object({
  name: yup
    .string()
    .trim()
    .required("Enter the estate name")
    .min(2, "The estate name needs at least 2 characters")
    .max(80, "Keep the estate name to 80 characters"),
  associationName: yup
    .string()
    .trim()
    .required("Enter the residents’ association")
    .min(2, "The association name needs at least 2 characters")
    .max(120, "Keep the association name to 120 characters"),
  address: yup
    .string()
    .trim()
    .required("Enter the estate address")
    .min(5, "The address needs at least 5 characters")
    .max(200, "Keep the address to 200 characters"),
  rcNumber: yup.string().trim().matches(RC_NUMBER_PATTERN, {
    message: "Enter the number as RC and 4 to 8 digits, like RC 1849302",
    excludeEmptyString: true,
  }),
});

/** Longest title of the estate rules document (`EstateRulesDocumentRequest`). */
export const RULES_TITLE_MAX_LENGTH = 120;

/** Settings — Estate & gates: "Estate rules" (not designed). */
export const estateRulesDocumentSchema = yup.object({
  title: yup
    .string()
    .trim()
    // Proposed copy
    .required("Enter a title for the rules")
    .max(
      RULES_TITLE_MAX_LENGTH,
      // Proposed copy
      `Keep the title to ${RULES_TITLE_MAX_LENGTH} characters`,
    ),
});

export const GATE_TRAFFIC_OPTIONS: { value: GateTraffic; title: string }[] = [
  { value: "VEHICLES_AND_PEOPLE", title: "Vehicles and people" },
  { value: "VEHICLES", title: "Vehicles" },
  { value: "PEOPLE_ONLY", title: "People only" },
];

export type GateOpenMode = "ALL_DAY" | "SET_HOURS";

export const GATE_OPEN_MODE_OPTIONS: { value: GateOpenMode; title: string }[] =
  [
    { value: "ALL_DAY", title: "24 hours" },
    { value: "SET_HOURS", title: "Set hours" },
  ];

/** ISO weekdays 1–7, as the contract's `openDays`. */
export const GATE_WEEKDAYS = [
  { isoDay: 1, label: "Mon" },
  { isoDay: 2, label: "Tue" },
  { isoDay: 3, label: "Wed" },
  { isoDay: 4, label: "Thu" },
  { isoDay: 5, label: "Fri" },
  { isoDay: 6, label: "Sat" },
  { isoDay: 7, label: "Sun" },
];

/** Longest name of a shift pattern ("Day", "Night", "Early morning"). */
const SHIFT_NAME_MAX_LENGTH = 30;

/**
 * not designed: one row of the gate editor's "Shifts" list (EST-116). A
 * shift that ends at or before its start runs into the next morning
 * ("Night" 7 pm – 7 am), so only equal times are refused.
 */
const gateShiftSchema = yup.object({
  name: yup
    .string()
    .trim()
    // Proposed copy
    .required("Enter a name for the shift")
    // Proposed copy
    .max(SHIFT_NAME_MAX_LENGTH, "Keep the shift name to 30 characters"),
  // Proposed copy
  startsAt: yup.string().required("Choose when the shift starts"),
  endsAt: yup
    .string()
    // Proposed copy
    .required("Choose when the shift ends")
    // Proposed copy
    .notOneOf([yup.ref("startsAt")], "End time must differ from start time"),
});

/** not designed: the gate editor of 199 · Settings — Estate & gates (estate PRD 6.13). */
export const gateSchema = yup.object({
  name: yup
    .string()
    .trim()
    .required("Enter a name for the gate")
    .max(40, "Keep the gate name to 40 characters"),
  descriptor: yup
    .string()
    .trim()
    .max(80, "Keep the description to 80 characters"),
  traffic: yup
    .string()
    .oneOf(GATE_TRAFFIC_OPTIONS.map((trafficOption) => trafficOption.value))
    .required("Choose who the gate is for"),
  openMode: yup
    .string()
    .oneOf(GATE_OPEN_MODE_OPTIONS.map((openModeOption) => openModeOption.value))
    .required("Choose when the gate is open"),
  opensAt: yup.string().when("openMode", {
    is: "SET_HOURS",
    then: (timeRule) => timeRule.required("Choose when the gate opens"),
  }),
  closesAt: yup.string().when("openMode", {
    is: "SET_HOURS",
    then: (timeRule) =>
      timeRule
        .required("Choose when the gate closes")
        .notOneOf(
          [yup.ref("opensAt")],
          "Closing time must differ from opening time",
        ),
  }),
  openDays: yup
    .array()
    .of(yup.number().required())
    .when("openMode", {
      is: "SET_HOURS",
      then: (daysRule) => daysRule.min(1, "Choose at least one day"),
    }),
  shifts: yup
    .array()
    .of(gateShiftSchema)
    .test(
      "unique-shift-names",
      // Proposed copy
      "Give each shift its own name",
      (shifts) => {
        const shiftNames = (shifts ?? []).map((shift) =>
          (shift.name ?? "").trim().toLowerCase(),
        );
        return new Set(shiftNames).size === shiftNames.length;
      },
    ),
});

export const ACCOUNT_NUMBER_LENGTH = 10;

/** not designed: "Change the estate account" (estate PRD 6.13). */
export const estateAccountSchema = yup.object({
  bankCode: yup.string().required("Choose the bank"),
  accountNumber: yup
    .string()
    .required("Enter the account number")
    .matches(
      new RegExp(`^\\d{${ACCOUNT_NUMBER_LENGTH}}$`),
      "Enter the 10-digit account number",
    ),
});

/** 200 · Settings — Visitor rules: every value is chosen from a fixed list. */
export const visitorRulesSchema = yup.object({
  askResidentForWalkIns: yup.boolean().required(),
  photoEveryWalkIn: yup.boolean().required(),
  idRequiredForWalkIns: yup.boolean().required(),
  longestGuestPassHours: yup.number().required().positive(),
  guestsPerEvent: yup.number().required().positive(),
  deliveryLimitMinutes: yup.number().required().positive(),
  residentsCanAddStaff: yup.boolean().required(),
  quietFrom: yup.string().required("Choose when quiet hours start"),
  quietTo: yup
    .string()
    .required("Choose when quiet hours end")
    .notOneOf(
      [yup.ref("quietFrom")],
      "Quiet hours must end at a different time than they start.",
    ),
  visitRetentionMonths: yup.number().required().positive(),
});
