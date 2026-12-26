import { parseNairaInput, todayDayKey } from "@gatepass/core";
import * as yup from "yup";
import type { LevyScope } from "@/api/interfaces/levies";

/** 194 · Levies & payments — bill a levy (rules from the estate PRD 6.11). */

const KOBO_PER_NAIRA = 100;
export const LEVY_NAME_MINIMUM_LENGTH = 3;
export const LEVY_NAME_MAXIMUM_LENGTH = 80;
export const MINIMUM_AMOUNT_KOBO = 100 * KOBO_PER_NAIRA;
const MAXIMUM_AMOUNT_KOBO = 10_000_000 * KOBO_PER_NAIRA;

export interface BillLevyValues {
  name: string;
  /** As typed, with thousands separators: "8,000". */
  amount: string;
  /** `YYYY-MM-DD` in estate time. */
  dueOn: string;
  scope: LevyScope;
  streetIds: string[];
  blockIds: string[];
  /** Unit tags of the estate ("Phase 2"), when it has any. */
  tags: string[];
}

/** The typed amount in kobo, or `null` while it is not a valid amount. */
export function levyAmountKoboOf(enteredAmount: string): number | null {
  const amountKobo = parseNairaInput(enteredAmount);
  const isWholeNaira = amountKobo !== null && amountKobo % KOBO_PER_NAIRA === 0;
  return isWholeNaira &&
    amountKobo >= MINIMUM_AMOUNT_KOBO &&
    amountKobo <= MAXIMUM_AMOUNT_KOBO
    ? amountKobo
    : null;
}

const dueDateRule = yup
  .string()
  .required("Choose the due date")
  .test(
    "today-or-later",
    "The due date must be today or later",
    (dueOn) => !dueOn || dueOn >= todayDayKey(),
  );

export const billLevySchema = yup.object({
  name: yup
    .string()
    .trim()
    .required("Enter a name for the levy")
    .min(
      LEVY_NAME_MINIMUM_LENGTH,
      `The name needs at least ${LEVY_NAME_MINIMUM_LENGTH} characters`,
    )
    .max(
      LEVY_NAME_MAXIMUM_LENGTH,
      `Keep the name to ${LEVY_NAME_MAXIMUM_LENGTH} characters`,
    ),
  amount: yup
    .string()
    .required("Enter the amount per unit")
    .test(
      "levy-amount",
      "Enter whole naira between ₦100 and ₦10,000,000",
      (enteredAmount) => levyAmountKoboOf(enteredAmount ?? "") !== null,
    ),
  dueOn: dueDateRule,
  scope: yup
    .string()
    .oneOf(["ALL_UNITS", "CHOSEN_UNITS"])
    .required("Choose who pays"),
  streetIds: yup.array().of(yup.string().required()).required(),
  tags: yup.array().of(yup.string().required()).required(),
  blockIds: yup
    .array()
    .of(yup.string().required())
    .required()
    .test(
      "chosen-units",
      "Choose at least one street or block",
      function validateChosenUnits(blockIds) {
        const { scope, streetIds, tags } = this.parent as BillLevyValues;
        return (
          scope !== "CHOSEN_UNITS" ||
          streetIds.length > 0 ||
          tags.length > 0 ||
          (blockIds ?? []).length > 0
        );
      },
    ),
});

/** "Change the due date" (not designed; estate PRD 6.11). */
export interface ChangeDueDateValues {
  dueOn: string;
}

export const changeDueDateSchema = yup.object({ dueOn: dueDateRule });
