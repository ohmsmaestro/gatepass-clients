import { parseNuban } from "@gatepass/core";
import { z } from "zod";

/**
 * The "New account" card of 133. The account number is the text as typed;
 * the ten digits are parsed from it for the requests. The schedule is not
 * part of the form: a change keeps the one the account has.
 */
export const changePayoutFormSchema = z.object({
  bankCode: z.string().min(1),
  accountNumber: z
    .string()
    .refine((enteredText) => parseNuban(enteredText) !== null),
});

export type ChangePayoutFormValues = z.infer<typeof changePayoutFormSchema>;
