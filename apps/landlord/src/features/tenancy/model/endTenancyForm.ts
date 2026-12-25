import type { AppError, Schema } from "@gatepass/api-client";
import {
  addMonthsToDayKey,
  formatNairaInput,
  parseNairaInput,
  refundAfterDeductions,
  todayDayKey,
} from "@gatepass/core";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";

export type EndTenancyReason = Schema<"LandlordEndTenancyRequest">["reason"];

/** Longest "What for" of a deduction (TICKETS LND-171). */
export const DEDUCTION_LABEL_MAXIMUM_LENGTH = 60;

/** Most move-out photos (TICKETS LND-171). */
export const MOVE_OUT_PHOTO_LIMIT = 10;

/** One line taken off the deposit. `localId` only orders and keys the rows. */
export interface EndTenancyDeduction {
  localId: string;
  label: string;
  amountKobo: number;
}

/**
 * 124 · End tenancy: reason, dates and the two switches. Dates are
 * `YYYY-MM-DD` day keys, `null` while empty. Deductions and files are kept
 * beside the form.
 */
export const endTenancyFormSchema = z
  .object({
    reason: z.enum([
      "PERIOD_ENDED",
      "TENANT_MOVING_OUT",
      "BREACH_NOTICE",
      "OTHER",
    ]),
    noticeServedOn: z.string().nullable(),
    moveOutOn: z.string().nullable(),
    stopAccessOnMoveOut: z.boolean(),
    markVacantAfter: z.boolean(),
  })
  .superRefine((formValues, refinement) => {
    if (formValues.noticeServedOn === null) {
      refinement.addIssue({
        code: "custom",
        path: ["noticeServedOn"],
        message: copy.s124.noticeServedRequired,
      });
    }
    if (formValues.moveOutOn === null) {
      refinement.addIssue({
        code: "custom",
        path: ["moveOutOn"],
        message: copy.s124.moveOutRequired,
      });
    } else if (formValues.moveOutOn < todayDayKey()) {
      refinement.addIssue({
        code: "custom",
        path: ["moveOutOn"],
        message: copy.s124.moveOutInPast,
      });
    }
  });

export type EndTenancyFormValues = z.infer<typeof endTenancyFormSchema>;

/** The reason cards, in the artboard's order. */
export const END_TENANCY_REASON_OPTIONS: readonly {
  value: EndTenancyReason;
  label: string;
}[] = [
  { value: "PERIOD_ENDED", label: copy.s124.reasons.PERIOD_ENDED },
  { value: "TENANT_MOVING_OUT", label: copy.s124.reasons.TENANT_MOVING_OUT },
  { value: "BREACH_NOTICE", label: copy.s124.reasons.BREACH_NOTICE },
  { value: "OTHER", label: copy.s124.reasons.OTHER },
];

/**
 * What the form opens with: the period ended, notice served today, moving
 * out when the tenancy ends (today if that day has passed), both switches on.
 */
export function endTenancyDefaultValues(
  tenancy: Schema<"LandlordTenancy">,
): EndTenancyFormValues {
  const todayKey = todayDayKey();
  return {
    reason: "PERIOD_ENDED",
    noticeServedOn: todayKey,
    moveOutOn: tenancy.endsOn < todayKey ? todayKey : tenancy.endsOn,
    stopAccessOnMoveOut: true,
    markVacantAfter: true,
  };
}

/** Whether the move-out day comes before notice served + the notice period. */
export function isSoonerThanNoticePeriod(
  noticeServedOn: string | null,
  moveOutOn: string | null,
  noticePeriodMonths: number,
): boolean {
  if (noticeServedOn === null || moveOutOn === null) {
    return false;
  }
  return moveOutOn < addMonthsToDayKey(noticeServedOn, noticePeriodMonths);
}

/**
 * Checks a deduction typed into the sheet. Answers the amount in kobo, or
 * which field is wrong: the label is empty, the amount is not above zero,
 * or it is more than what is left to refund.
 */
export function checkDeduction(
  label: string,
  amountText: string,
  remainingRefundKobo: number,
):
  | { isValid: true; amountKobo: number }
  | { isValid: false; problem: "LABEL" | "AMOUNT" | "ABOVE_REFUND" } {
  if (label.trim().length === 0) {
    return { isValid: false, problem: "LABEL" };
  }
  const amountKobo = parseNairaInput(amountText);
  if (amountKobo === null || amountKobo <= 0) {
    return { isValid: false, problem: "AMOUNT" };
  }
  if (amountKobo > remainingRefundKobo) {
    return { isValid: false, problem: "ABOVE_REFUND" };
  }
  return { isValid: true, amountKobo };
}

/** A saved amount as the money field shows it: `7500000` → "75,000". */
export function deductionAmountText(amountKobo: number): string {
  return formatNairaInput(String(Math.round(amountKobo / 100)));
}

/**
 * The most a deduction may be: the deposit less every other deduction. The
 * row being edited (`editedLocalId`) does not count against itself.
 */
export function refundLeftForDeduction(
  depositKobo: number,
  deductions: readonly EndTenancyDeduction[],
  editedLocalId: string | null,
): number {
  return refundAfterDeductions(
    depositKobo,
    deductions
      .filter((deduction) => deduction.localId !== editedLocalId)
      .map((deduction) => deduction.amountKobo),
  );
}

/** Longest note sent with revised deductions. */
export const REVISION_NOTE_MAXIMUM_LENGTH = 300;

/** The request that revises the deductions of an ending tenancy (118). */
export function reviseDeductionsRequest(
  deductions: readonly EndTenancyDeduction[],
  note: string,
): Schema<"LandlordReviseDeductionsRequest"> {
  const trimmedNote = note.trim();
  return {
    deductions: deductions.map((deduction) => ({
      label: deduction.label,
      amountKobo: deduction.amountKobo,
    })),
    ...(trimmedNote.length === 0 ? {} : { note: trimmedNote }),
  };
}

/** Whether the platform still takes revised deductions for this ending. */
export function canReviseDeductions(
  ending: Schema<"LandlordTenancyEnd">,
): boolean {
  return (
    ending.deductionsStatus === "AWAITING_TENANT" ||
    ending.deductionsStatus === "DISPUTED"
  );
}

interface EndTenancyAttachments {
  deductions: readonly EndTenancyDeduction[];
  noticeLetterFileId: string | undefined;
  photoFileIds: readonly string[];
}

/** The request for valid form values; `null` when a date is missing. */
export function endTenancyRequestFromForm(
  formValues: EndTenancyFormValues,
  attachments: EndTenancyAttachments,
): Schema<"LandlordEndTenancyRequest"> | null {
  if (formValues.noticeServedOn === null || formValues.moveOutOn === null) {
    return null;
  }
  return {
    reason: formValues.reason,
    noticeServedOn: formValues.noticeServedOn,
    moveOutOn: formValues.moveOutOn,
    ...(attachments.noticeLetterFileId === undefined
      ? {}
      : { noticeLetterFileId: attachments.noticeLetterFileId }),
    deductions: attachments.deductions.map((deduction) => ({
      label: deduction.label,
      amountKobo: deduction.amountKobo,
    })),
    photoFileIds: [...attachments.photoFileIds],
    stopAccessOnMoveOut: formValues.stopAccessOnMoveOut,
    markVacantAfter: formValues.markVacantAfter,
  };
}

const REQUEST_DATE_FIELDS = ["noticeServedOn", "moveOutOn"] as const;

/** A date field a `VALIDATION_FAILED` answer names, with the platform's sentence for it. */
export interface RefusedEndTenancyField {
  field: (typeof REQUEST_DATE_FIELDS)[number];
  message: string | undefined;
}

/** The date fields a `VALIDATION_FAILED` answer names. */
export function refusedEndTenancyFields(
  error: AppError,
): RefusedEndTenancyField[] {
  return REQUEST_DATE_FIELDS.filter(
    (requestField) => error.fieldIssue(requestField) !== undefined,
  ).map((requestField) => ({
    field: requestField,
    message: error.fieldMessage(requestField),
  }));
}
