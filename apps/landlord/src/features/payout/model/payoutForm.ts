import type { Schema } from "@gatepass/api-client";
import { parseNuban } from "@gatepass/core";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";

export type PayoutSchedule = Schema<"LandlordPayoutSchedule">;

/**
 * 109 · Payout account. The account number is the text as typed (grouped
 * 4-4-2); the ten digits are parsed from it for the requests.
 */
export const payoutFormSchema = z.object({
  bankCode: z.string().min(1),
  accountNumber: z
    .string()
    .refine((enteredText) => parseNuban(enteredText) !== null),
  schedule: z.enum(["NEXT_DAY", "WEEKLY", "MONTHLY"]),
  useForAll: z.boolean(),
});

export type PayoutFormValues = z.infer<typeof payoutFormSchema>;

export const SCHEDULE_OPTIONS: readonly {
  value: PayoutSchedule;
  label: string;
}[] = [
  { value: "NEXT_DAY", label: copy.s109.scheduleNextDay },
  { value: "WEEKLY", label: copy.s109.scheduleWeekly },
  { value: "MONTHLY", label: copy.s109.scheduleMonthly },
];

/** The line under the schedule control on 109. */
export const SCHEDULE_NOTES: Record<PayoutSchedule, string> = {
  NEXT_DAY: copy.s109.noteNextDay,
  WEEKLY: copy.s109.noteWeekly,
  MONTHLY: copy.s109.noteMonthly,
};

/** The "Schedule" row of 110. */
export const SCHEDULE_SUMMARIES: Record<PayoutSchedule, string> = {
  NEXT_DAY: copy.s110.scheduleNextDay,
  WEEKLY: copy.s110.scheduleWeekly,
  MONTHLY: copy.s110.scheduleMonthly,
};

/** The body sentence of 110 for a masked account such as "GTBank •••• 4821". */
export function savedAccountSentence(
  schedule: PayoutSchedule,
  maskedAccount: string,
): string {
  if (schedule === "WEEKLY") {
    return copy.s110.bodyWeekly(maskedAccount);
  }
  if (schedule === "MONTHLY") {
    return copy.s110.bodyMonthly(maskedAccount);
  }
  return copy.s110.bodyNextDay(maskedAccount);
}
