import { z } from "zod";
import { copy } from "../../../shared/copy/en";

/** Longest email address the form accepts (RFC 5321). */
export const EMAIL_MAXIMUM_LENGTH = 254;

/**
 * 140 · Profile: the only typed field. Empty means "no email"; anything
 * else must look like an address.
 */
export const profileFormSchema = z.object({
  email: z
    .string()
    .trim()
    .max(EMAIL_MAXIMUM_LENGTH, copy.s140.emailInvalid)
    .refine(
      (enteredEmail) =>
        enteredEmail.length === 0 ||
        z.string().email().safeParse(enteredEmail).success,
      copy.s140.emailInvalid,
    ),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;

/** How an email change reads on 141: new address, removed, or untouched. */
export function emailChange(
  savedEmail: string | undefined,
  enteredEmail: string,
): "unchanged" | "changed" | "removed" {
  const previousEmail = (savedEmail ?? "").trim();
  const nextEmail = enteredEmail.trim();
  if (previousEmail.toLowerCase() === nextEmail.toLowerCase()) {
    return "unchanged";
  }
  return nextEmail.length === 0 ? "removed" : "changed";
}

/**
 * The `email` of `PATCH /auth/me` for a change: the new address, or an
 * explicit `null`, which takes the address off the account. An empty
 * string is refused by the platform (`422` on `email`).
 */
export function emailForUpdate(enteredEmail: string): string | null {
  const trimmedEmail = enteredEmail.trim();
  return trimmedEmail.length === 0 ? null : trimmedEmail;
}
