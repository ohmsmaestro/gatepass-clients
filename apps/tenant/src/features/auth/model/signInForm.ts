import {
  MOBILE_PASSWORD_MINIMUM_LENGTH,
  nigerianPhoneSchema,
} from "@gatepass/core";
import { z } from "zod";

/** Sign in: a Nigerian mobile number and a password of at least 8 characters. */
export const signInFormSchema = z.object({
  phone: nigerianPhoneSchema,
  password: z.string().min(MOBILE_PASSWORD_MINIMUM_LENGTH),
});

export type SignInFormInput = z.input<typeof signInFormSchema>;
export type SignInFormValues = z.output<typeof signInFormSchema>;

/** Step 1 of password reset: the account's phone number. */
export const phoneFormSchema = z.object({ phone: nigerianPhoneSchema });

export type PhoneFormInput = z.input<typeof phoneFormSchema>;
export type PhoneFormValues = z.output<typeof phoneFormSchema>;
