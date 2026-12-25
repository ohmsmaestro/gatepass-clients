import {
  ageInYears,
  parseDateOfBirth,
  parseIdentityNumber,
} from "@gatepass/core";
import { z } from "zod";
import { copy } from "../../../shared/copy/en";

const MINIMUM_AGE_YEARS = 18;

/**
 * 107 · Verify your identity: 11 digits (BVN or NIN) and a real date of
 * birth of someone at least 18. The values are the text as typed; the
 * request values are parsed from them at submit.
 */
export const identityFormSchema = z.object({
  method: z.enum(["BVN", "NIN"]),
  identityNumber: z
    .string()
    .refine(
      (enteredText) => parseIdentityNumber(enteredText) !== null,
      copy.s107.identityNumberIncomplete,
    ),
  dateOfBirth: z.string().superRefine((enteredText, context) => {
    const dateOfBirth = parseDateOfBirth(enteredText);
    if (dateOfBirth === null) {
      context.addIssue({
        code: "custom",
        message: copy.s107.dateOfBirthInvalid,
      });
      return;
    }
    const age = ageInYears(dateOfBirth);
    if (age < MINIMUM_AGE_YEARS) {
      context.addIssue({
        code: "custom",
        message:
          age < 0
            ? copy.s107.dateOfBirthInvalid
            : copy.s107.dateOfBirthUnderAge,
      });
    }
  }),
});

export type IdentityFormValues = z.infer<typeof identityFormSchema>;
