import * as yup from "yup";
import type {
  IncidentCategory,
  IncidentOutcome,
  IncidentType,
} from "@/api/interfaces/incidents";

/** "Log an incident" (not designed; rules from the estate PRD 6.5). */

/** Emergencies cannot be logged from the console. */
export type LoggedIncidentCategory = Exclude<IncidentCategory, "EMERGENCY">;

export const LOGGED_CATEGORY_OPTIONS: {
  value: LoggedIncidentCategory;
  title: string;
  description: string;
}[] = [
  { value: "GATE", title: "Gate", description: "Something at a gate" },
  { value: "VISIT", title: "Visit", description: "About a visitor" },
  { value: "ESTATE", title: "Estate", description: "Anywhere else" },
];

/** The platform's type for an incident logged under each card. */
export const LOGGED_CATEGORY_TYPES: Record<
  LoggedIncidentCategory,
  IncidentType
> = {
  GATE: "OTHER",
  VISIT: "OTHER",
  ESTATE: "ESTATE_ISSUE",
};

export const INCIDENT_TITLE_MINIMUM_LENGTH = 3;
export const INCIDENT_TITLE_MAXIMUM_LENGTH = 80;
export const INCIDENT_DETAILS_MAXIMUM_LENGTH = 1000;

export interface LogIncidentValues {
  category: LoggedIncidentCategory;
  title: string;
  details: string;
  /** Empty for "Not at a gate". */
  gateId: string;
  /** Empty for "Unassigned". */
  ownerUserId: string;
}

export const logIncidentSchema = yup.object({
  category: yup
    .string()
    .oneOf(LOGGED_CATEGORY_OPTIONS.map((option) => option.value))
    .required("Choose a type"),
  title: yup
    .string()
    .trim()
    .required("Say what happened")
    .min(
      INCIDENT_TITLE_MINIMUM_LENGTH,
      `Use at least ${INCIDENT_TITLE_MINIMUM_LENGTH} characters`,
    )
    .max(
      INCIDENT_TITLE_MAXIMUM_LENGTH,
      `Keep it to ${INCIDENT_TITLE_MAXIMUM_LENGTH} characters`,
    ),
  details: yup
    .string()
    .trim()
    .max(
      INCIDENT_DETAILS_MAXIMUM_LENGTH,
      `Keep the details to ${INCIDENT_DETAILS_MAXIMUM_LENGTH} characters`,
    ),
  gateId: yup.string(),
  ownerUserId: yup.string(),
});

/** "Add a note" on 169 · Gate 1 — incident detail. */
export const INCIDENT_NOTE_MAXIMUM_LENGTH = 1000;

export interface IncidentNoteValues {
  text: string;
}

export const incidentNoteSchema = yup.object({
  text: yup
    .string()
    .trim()
    .required("Write what you did")
    .max(
      INCIDENT_NOTE_MAXIMUM_LENGTH,
      `Keep the note to ${INCIDENT_NOTE_MAXIMUM_LENGTH} characters`,
    ),
});

/** 170 · Gate 1 — close incident. */

/** "Outcome" cards, in the design's order; the first is the default. */
export const INCIDENT_OUTCOME_OPTIONS: {
  value: IncidentOutcome;
  title: string;
  description: string;
}[] = [
  {
    value: "HANDLED_ON_SITE",
    title: "Handled on site",
    description: "No police or outside help",
  },
  {
    value: "AUTHORITIES_CALLED",
    title: "Police or LASEMA called",
    description: "Add the report number",
  },
  {
    value: "FALSE_ALARM",
    title: "False alarm",
    description: "Pressed by mistake",
  },
  {
    value: "STILL_A_RISK",
    title: "Still a risk",
    description: "Keep it open as watching",
  },
];

export const CLOSING_NOTE_MINIMUM_LENGTH = 5;
export const CLOSING_NOTE_MAXIMUM_LENGTH = 500;
export const REPORT_NUMBER_MINIMUM_LENGTH = 3;
export const REPORT_NUMBER_MAXIMUM_LENGTH = 40;

export interface CloseIncidentValues {
  outcome: IncidentOutcome;
  /** Used with "Police or LASEMA called" only. */
  reportNumber: string;
  closingNote: string;
  closeLinked: boolean;
}

export const closeIncidentSchema = yup.object({
  outcome: yup
    .string()
    .oneOf(INCIDENT_OUTCOME_OPTIONS.map((option) => option.value))
    .required("Choose an outcome"),
  reportNumber: yup
    .string()
    .trim()
    .when("outcome", {
      is: "AUTHORITIES_CALLED",
      then: (reportNumberRule) =>
        reportNumberRule
          .required("Enter the report number")
          .min(
            REPORT_NUMBER_MINIMUM_LENGTH,
            `Use at least ${REPORT_NUMBER_MINIMUM_LENGTH} characters`,
          )
          .max(
            REPORT_NUMBER_MAXIMUM_LENGTH,
            `Keep it to ${REPORT_NUMBER_MAXIMUM_LENGTH} characters`,
          ),
    }),
  closingNote: yup
    .string()
    .trim()
    .required("Write a closing note")
    .min(
      CLOSING_NOTE_MINIMUM_LENGTH,
      `The note needs at least ${CLOSING_NOTE_MINIMUM_LENGTH} characters`,
    )
    .max(
      CLOSING_NOTE_MAXIMUM_LENGTH,
      `Keep the note to ${CLOSING_NOTE_MAXIMUM_LENGTH} characters`,
    ),
  closeLinked: yup.boolean().required(),
});
