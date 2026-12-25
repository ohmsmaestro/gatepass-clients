import type { AppError } from "@gatepass/api-client";
import { inviteCodeSchema, normalizeNigerianPhone } from "@gatepass/core";
import { z } from "zod";
import { copy } from "../../../copy/en";
import type { InvitePreview } from "../../../state/signupFlow";

export const inviteCodeFormSchema = z.object({ inviteCode: inviteCodeSchema });

export type InviteCodeFormInput = z.input<typeof inviteCodeFormSchema>;

/** 08: the other person's number is optional, but must be a phone when typed. */
export const inviteRequestFormSchema = z.object({
  theirPhone: z
    .string()
    .trim()
    .refine(
      (enteredPhone) =>
        enteredPhone === "" || normalizeNigerianPhone(enteredPhone) !== null,
    ),
});

export type InviteRequestFormValues = z.infer<typeof inviteRequestFormSchema>;

/** What the invite card under the code field shows. */
export type InviteLookupState =
  | { kind: "idle" }
  | { kind: "lookingUp" }
  | { kind: "found"; invite: InvitePreview }
  | { kind: "notFound" }
  | { kind: "expired"; inviterName: string | undefined }
  | { kind: "alreadyUsed" }
  | { kind: "failed"; error: AppError };

interface InviteLookupInput {
  isCodeComplete: boolean;
  isLoading: boolean;
  invite: InvitePreview | undefined;
  error: AppError | null;
}

/**
 * Maps the lookup of `GET /public/invites/{code}` to a card state. Only a
 * `WAITING` invite is live; a cancelled invite reads as expired because the
 * way forward is the same (ask for a new one).
 */
export function resolveInviteLookup({
  isCodeComplete,
  isLoading,
  invite,
  error,
}: InviteLookupInput): InviteLookupState {
  if (!isCodeComplete) {
    return { kind: "idle" };
  }
  if (isLoading) {
    return { kind: "lookingUp" };
  }
  if (error !== null) {
    if (error.code === "INVITE_NOT_FOUND" || error.code === "NOT_FOUND") {
      return { kind: "notFound" };
    }
    if (error.code === "INVITE_EXPIRED") {
      return { kind: "expired", inviterName: undefined };
    }
    return { kind: "failed", error };
  }
  if (invite === undefined) {
    return { kind: "idle" };
  }
  if (invite.status === "WAITING") {
    return { kind: "found", invite };
  }
  if (invite.status === "ACCEPTED") {
    return { kind: "alreadyUsed" };
  }
  return { kind: "expired", inviterName: invite.inviterName };
}

const ROLE_LABELS: Record<InvitePreview["type"], string> = {
  TENANT: copy.joinInvite.roleTenant,
  LANDLORD: copy.joinInvite.roleLandlord,
  HOUSEHOLD: copy.joinInvite.roleHousehold,
  CARETAKER: copy.joinInvite.roleCaretaker,
};

/** "Tenant · House 12, Palm Estate" */
export function inviteRoleAndPlace(invite: InvitePreview): string {
  return copy.joinInvite.roleAndPlace(
    ROLE_LABELS[invite.type],
    `${invite.unitsLabel}, ${invite.estateName}`,
  );
}

/** Tenant and household invites are accepted in this app; the rest belong to the landlord app. */
export function isResidentInvite(invite: InvitePreview): boolean {
  return invite.type === "TENANT" || invite.type === "HOUSEHOLD";
}
