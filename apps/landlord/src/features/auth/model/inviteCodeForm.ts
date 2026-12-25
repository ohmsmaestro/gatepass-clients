import { inviteCodeSchema } from "@gatepass/core";
import { z } from "zod";

/** The invite code sheet: `AAA-XXXX`; case and the dash are forgiven. */
export const inviteCodeFormSchema = z.object({ inviteCode: inviteCodeSchema });

export type InviteCodeFormInput = z.input<typeof inviteCodeFormSchema>;
export type InviteCodeFormValues = z.output<typeof inviteCodeFormSchema>;
