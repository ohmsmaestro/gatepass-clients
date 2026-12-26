import type { AppError, Schema } from "@gatepass/api-client";
import { formatNairaInput, parseNairaInput } from "@gatepass/core";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";
import type { DisputeDetail } from "./disputeView";

export type DisputeResponse =
  Schema<"LandlordDisputeResponseRequest">["response"];

/** Longest "Note to {first name}" (the counter reads "71/300"). */
export const DISPUTE_NOTE_MAXIMUM_LENGTH = 300;

/** Most files under "Your evidence". */
export const DISPUTE_EVIDENCE_LIMIT = 10;

const KOBO_PER_NAIRA = 100;

/**
 * 131 · Payment dispute: the response, the corrected amount as typed (whole
 * naira with separators) and the note. Evidence files are kept beside the form.
 */
const disputeResponseFields = z.object({
  response: z.enum(["CORRECT_RECORD", "DISAGREE"]),
  correctedAmount: z.string(),
  note: z
    .string()
    .trim()
    .min(1, copy.s131.noteRequired)
    .max(DISPUTE_NOTE_MAXIMUM_LENGTH),
});

/**
 * A payment made in the app cannot be corrected in part: the platform
 * returns the whole of it to the tenant's wallet and the bill is owed again.
 * The form then asks for no amount and the answer says what really happens.
 */
export function isRefundedWhole(
  dispute: Pick<DisputeDetail, "subjectType">,
): boolean {
  return dispute.subjectType === "PAYMENT";
}

/** The form's rules: a correction needs its amount, except a whole refund. */
export function disputeResponseFormSchemaFor(
  dispute: Pick<DisputeDetail, "subjectType">,
) {
  return disputeResponseFields.superRefine((formValues, refinement) => {
    if (formValues.response !== "CORRECT_RECORD" || isRefundedWhole(dispute)) {
      return;
    }
    // Zero is an answer: it withdraws an off-app record the tenant says
    // was never paid, and agrees to no deductions at all.
    const correctedAmountKobo = parseNairaInput(formValues.correctedAmount);
    if (correctedAmountKobo === null) {
      refinement.addIssue({
        code: "custom",
        path: ["correctedAmount"],
        message: copy.s131.correctedAmountRequired,
      });
    }
  });
}

export type DisputeResponseFormValues = z.infer<typeof disputeResponseFields>;

/** The response options, in the artboard's order. */
export const DISPUTE_RESPONSE_OPTIONS: readonly {
  value: DisputeResponse;
  label: string;
}[] = [
  { value: "CORRECT_RECORD", label: copy.s131.response.CORRECT_RECORD },
  { value: "DISAGREE", label: copy.s131.response.DISAGREE },
];

/** The reasons that say no money changed hands at all. */
const NOTHING_PAID_REASONS: readonly DisputeDetail["tenantSays"]["reason"][] = [
  "NOT_PAID",
  "NOT_RECEIVED",
];

/**
 * What the form opens with: "Correct my record", the corrected amount
 * pre-filled with what the tenant says, no note. Without a stated amount
 * the field is empty, except for an off-app record the tenant says was not
 * paid or not received: correcting that record means ₦0 (it is withdrawn),
 * which is what the platform would take were the amount left out.
 */
export function disputeResponseDefaultValues(
  dispute: DisputeDetail,
): DisputeResponseFormValues {
  const tenantAmountKobo = dispute.tenantSays.amountKobo;
  const saysNothingWasPaid =
    dispute.subjectType === "OFF_APP_PAYMENT" &&
    NOTHING_PAID_REASONS.includes(dispute.tenantSays.reason);
  return {
    response: "CORRECT_RECORD",
    correctedAmount:
      tenantAmountKobo !== undefined && tenantAmountKobo > 0
        ? formatNairaInput(
            String(Math.round(tenantAmountKobo / KOBO_PER_NAIRA)),
          )
        : saysNothingWasPaid
          ? "0"
          : "",
    note: "",
  };
}

/**
 * The request for valid form values; the amount only goes with a correction
 * that is not a whole refund.
 */
export function disputeResponseRequest(
  dispute: Pick<DisputeDetail, "subjectType">,
  formValues: DisputeResponseFormValues,
  evidenceFileIds: readonly string[],
): Schema<"LandlordDisputeResponseRequest"> {
  const correctedAmountKobo =
    formValues.response === "CORRECT_RECORD" && !isRefundedWhole(dispute)
      ? parseNairaInput(formValues.correctedAmount)
      : null;
  return {
    response: formValues.response,
    ...(correctedAmountKobo === null ? {} : { correctedAmountKobo }),
    note: formValues.note.trim(),
    evidenceFileIds: [...evidenceFileIds],
  };
}

const REQUEST_FIELDS = [
  { requestField: "correctedAmountKobo", formField: "correctedAmount" },
  { requestField: "note", formField: "note" },
] as const;

/** A field a `VALIDATION_FAILED` answer names, with the platform's sentence for it. */
export interface RefusedDisputeResponseField {
  field: (typeof REQUEST_FIELDS)[number]["formField"];
  message: string | undefined;
}

/** The form fields a `VALIDATION_FAILED` answer names. */
export function refusedDisputeResponseFields(
  error: AppError,
): RefusedDisputeResponseField[] {
  return REQUEST_FIELDS.filter(
    ({ requestField }) => error.fieldIssue(requestField) !== undefined,
  ).map(({ requestField, formField }) => ({
    field: formField,
    message: error.fieldMessage(requestField),
  }));
}
