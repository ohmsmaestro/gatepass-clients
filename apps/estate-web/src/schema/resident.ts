import { todayDayKey } from "@gatepass/core";
import * as yup from "yup";
import type { SuspensionReason } from "@/api/interfaces/residents";

/** 191 · Adaeze Obi — suspend access (rules from the estate PRD 6.10, D-32). */

export const SUSPENSION_REASON_OPTIONS: {
  value: SuspensionReason;
  label: string;
}[] = [
  { value: "ESTATE_RULES_BREACH", label: "Estate rules breach" },
  { value: "UNPAID_ESTATE_DUES", label: "Unpaid estate dues" },
  { value: "SECURITY_CONCERN", label: "Security concern" },
  { value: "OTHER", label: "Other" },
];

/** How long the pause lasts; "I lift it" has no end date. */
export type PauseUntilChoice =
  "UNTIL_LIFTED" | "DAYS_7" | "DAYS_30" | "PICK_A_DATE";

export const PAUSE_UNTIL_OPTIONS: { value: PauseUntilChoice; label: string }[] =
  [
    { value: "UNTIL_LIFTED", label: "I lift it" },
    { value: "DAYS_7", label: "For 7 days" },
    { value: "DAYS_30", label: "For 30 days" },
    { value: "PICK_A_DATE", label: "Pick a date" },
  ];

export const PAUSE_NOTE_MINIMUM_LENGTH = 10;
export const PAUSE_NOTE_MAXIMUM_LENGTH = 500;

export interface PauseAccessValues {
  reason: SuspensionReason;
  note: string;
  until: PauseUntilChoice;
  /** `YYYY-MM-DD` in estate time; used with "Pick a date" only. */
  untilDate: string;
  notifyLandlord: boolean;
}

export const pauseAccessSchema = yup.object({
  reason: yup
    .string()
    .oneOf(SUSPENSION_REASON_OPTIONS.map((reasonOption) => reasonOption.value))
    .required("Choose a reason"),
  note: yup
    .string()
    .trim()
    .required("Write a note for the household")
    .min(
      PAUSE_NOTE_MINIMUM_LENGTH,
      `The note needs at least ${PAUSE_NOTE_MINIMUM_LENGTH} characters`,
    )
    .max(
      PAUSE_NOTE_MAXIMUM_LENGTH,
      `Keep the note to ${PAUSE_NOTE_MAXIMUM_LENGTH} characters`,
    ),
  until: yup
    .string()
    .oneOf(PAUSE_UNTIL_OPTIONS.map((untilOption) => untilOption.value))
    .required("Choose how long the pause lasts"),
  untilDate: yup.string().when("until", {
    is: "PICK_A_DATE",
    then: (dateRule) =>
      dateRule
        .required("Choose the last day of the pause")
        .test(
          "future-date",
          "Choose a date after today",
          (untilDate) => (untilDate ?? "") > todayDayKey(),
        ),
  }),
  notifyLandlord: yup.boolean().required(),
});
