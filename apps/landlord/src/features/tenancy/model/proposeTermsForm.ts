import type { AppError, Schema } from "@gatepass/api-client";
import {
  addDaysToDayKey,
  formatNairaInput,
  parseNairaInput,
  periodEndDayKey,
  todayDayKey,
} from "@gatepass/core";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";

type RentFrequency = Schema<"LandlordRentFrequency">;

/** Longest note to the tenant, as the artboard's counter shows ("62/300"). */
export const PROPOSAL_NOTE_MAXIMUM_LENGTH = 300;

/** The reply date defaults to a week before the new terms start (artboard: 30 Dec for 6 Jan). */
const DEFAULT_REPLY_LEAD_DAYS = 7;

const KOBO_PER_NAIRA = 100;

/**
 * 122 · Propose new terms. Amounts are whole naira as typed (with
 * separators); dates are `YYYY-MM-DD` day keys, `null` while empty.
 */
export const proposeTermsFormSchema = z
  .object({
    rent: z
      .string()
      .refine((enteredText) => (parseNairaInput(enteredText) ?? 0) > 0, {
        message: copy.s122.rentRequired,
      }),
    frequency: z.enum(["YEARLY", "QUARTERLY", "MONTHLY"]),
    periodStart: z.string().nullable(),
    periodEnd: z.string().nullable(),
    serviceCharge: z.string(),
    deposit: z.string(),
    note: z.string().max(PROPOSAL_NOTE_MAXIMUM_LENGTH),
    replyBy: z.string().nullable(),
  })
  .superRefine((formValues, refinement) => {
    if (formValues.periodStart === null) {
      refinement.addIssue({
        code: "custom",
        path: ["periodStart"],
        message: copy.s122.startRequired,
      });
    }
    if (formValues.periodEnd === null) {
      refinement.addIssue({
        code: "custom",
        path: ["periodEnd"],
        message: copy.s122.endRequired,
      });
    } else if (
      formValues.periodStart !== null &&
      formValues.periodEnd <= formValues.periodStart
    ) {
      refinement.addIssue({
        code: "custom",
        path: ["periodEnd"],
        message: copy.s122.endAfterStart,
      });
    }
    if (formValues.replyBy === null) {
      refinement.addIssue({
        code: "custom",
        path: ["replyBy"],
        message: copy.s122.replyByRequired,
      });
    } else if (formValues.replyBy < todayDayKey()) {
      refinement.addIssue({
        code: "custom",
        path: ["replyBy"],
        message: copy.s122.replyByInPast,
      });
    } else if (
      formValues.periodStart !== null &&
      formValues.replyBy >= formValues.periodStart
    ) {
      refinement.addIssue({
        code: "custom",
        path: ["replyBy"],
        message: copy.s122.replyByBeforeStart,
      });
    }
  });

export type ProposeTermsFormValues = z.infer<typeof proposeTermsFormSchema>;

/** The "Rent is paid" options, in the artboard's order. */
export const PROPOSAL_FREQUENCY_OPTIONS: readonly {
  value: RentFrequency;
  label: string;
}[] = [
  { value: "YEARLY", label: copy.labels.rentFrequency.YEARLY },
  { value: "QUARTERLY", label: copy.labels.rentFrequency.QUARTERLY },
  { value: "MONTHLY", label: copy.labels.rentFrequency.MONTHLY },
];

function nairaTextFromKobo(amountKobo: number | undefined): string {
  return amountKobo !== undefined && amountKobo > 0
    ? formatNairaInput(String(Math.round(amountKobo / KOBO_PER_NAIRA)))
    : "";
}

/** The reply date offered for a start date: a week before, never in the past, or none. */
export function defaultReplyByDayKey(periodStart: string): string | null {
  const todayKey = todayDayKey();
  const weekBefore = addDaysToDayKey(periodStart, -DEFAULT_REPLY_LEAD_DAYS);
  const replyBy = weekBefore < todayKey ? todayKey : weekBefore;
  return replyBy < periodStart ? replyBy : null;
}

/**
 * What the form opens with: the day after the current period for one more
 * period at the current frequency, with the current charges. When the
 * landlord answers a counter-proposal ("Suggest again"), the tenant's
 * figures are filled in instead.
 */
export function proposeTermsDefaultValues(
  tenancy: Schema<"LandlordTenancy">,
  parentProposalId: string | undefined,
): ProposeTermsFormValues {
  const counterProposal =
    parentProposalId !== undefined &&
    tenancy.openProposal?.id === parentProposalId
      ? tenancy.openProposal.proposed
      : null;
  const currentTerms = tenancy.terms;
  const frequency = counterProposal?.frequency ?? currentTerms.frequency;
  const dayAfterCurrentPeriod = addDaysToDayKey(currentTerms.periodEnd, 1);
  const todayKey = todayDayKey();
  // A period that is already over cannot be continued from a past day.
  const nextStart =
    dayAfterCurrentPeriod < todayKey
      ? addDaysToDayKey(todayKey, 1)
      : dayAfterCurrentPeriod;
  const periodStart = counterProposal?.periodStart ?? nextStart;
  return {
    rent: nairaTextFromKobo(counterProposal?.rentKobo),
    frequency,
    periodStart,
    periodEnd:
      counterProposal?.periodEnd ?? periodEndDayKey(periodStart, frequency),
    serviceCharge: nairaTextFromKobo(
      counterProposal?.serviceChargeKobo ?? currentTerms.serviceChargeKobo,
    ),
    deposit: nairaTextFromKobo(
      counterProposal?.depositKobo ?? currentTerms.depositKobo,
    ),
    note: "",
    replyBy: defaultReplyByDayKey(periodStart),
  };
}

/** The request for valid form values; `null` when a required value is missing. */
export function proposalRequestFromForm(
  formValues: ProposeTermsFormValues,
  parentProposalId: string | undefined,
): Schema<"LandlordCreateProposalRequest"> | null {
  const rentKobo = parseNairaInput(formValues.rent);
  if (
    rentKobo === null ||
    formValues.periodStart === null ||
    formValues.periodEnd === null ||
    formValues.replyBy === null
  ) {
    return null;
  }
  const serviceChargeKobo = parseNairaInput(formValues.serviceCharge);
  const depositKobo = parseNairaInput(formValues.deposit);
  const note = formValues.note.trim();
  return {
    rentKobo,
    frequency: formValues.frequency,
    periodStart: formValues.periodStart,
    periodEnd: formValues.periodEnd,
    ...(serviceChargeKobo === null ? {} : { serviceChargeKobo }),
    ...(depositKobo === null ? {} : { depositKobo }),
    ...(note.length > 0 ? { note } : {}),
    replyBy: formValues.replyBy,
    ...(parentProposalId === undefined ? {} : { parentProposalId }),
  };
}

/** Request field → form field, for `VALIDATION_FAILED` answers. */
const REQUEST_FIELDS: readonly (readonly [
  string,
  keyof ProposeTermsFormValues,
])[] = [
  ["rentKobo", "rent"],
  ["frequency", "frequency"],
  ["periodStart", "periodStart"],
  ["periodEnd", "periodEnd"],
  ["serviceChargeKobo", "serviceCharge"],
  ["depositKobo", "deposit"],
  ["note", "note"],
  ["replyBy", "replyBy"],
];

/** A form field a `VALIDATION_FAILED` answer names, with the platform's sentence for it. */
export interface RefusedProposalField {
  field: keyof ProposeTermsFormValues;
  message: string | undefined;
}

/** The form fields a `VALIDATION_FAILED` answer names. */
export function refusedProposalFields(error: AppError): RefusedProposalField[] {
  return REQUEST_FIELDS.flatMap(([requestField, formField]) =>
    error.fieldIssue(requestField) === undefined
      ? []
      : [{ field: formField, message: error.fieldMessage(requestField) }],
  );
}

/**
 * The size of a rent change as a coarse bucket for analytics, never the
 * amounts: "decrease", "none", "1-10", "11-25", "26-50" or "over-50".
 */
export function percentChangeBucket(
  newRentKobo: number,
  currentRentKobo: number,
): string {
  if (currentRentKobo <= 0 || newRentKobo === currentRentKobo) {
    return "none";
  }
  if (newRentKobo < currentRentKobo) {
    return "decrease";
  }
  const percentIncrease =
    ((newRentKobo - currentRentKobo) / currentRentKobo) * 100;
  if (percentIncrease <= 10) {
    return "1-10";
  }
  if (percentIncrease <= 25) {
    return "11-25";
  }
  return percentIncrease <= 50 ? "26-50" : "over-50";
}
