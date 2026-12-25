import type { Schema } from "@gatepass/api-client";
import { create } from "zustand";

export type InvitePreview = Schema<"PublicInvitePreview">;
export type OwnershipType = NonNullable<
  Schema<"AuthSignupCompleteRequest">["ownershipType"]
>;

/** What the landlord typed on 104 · Your details (LandlordSignup.dc.html). */
export interface RegistrationDetails {
  firstName: string;
  lastName: string;
  middleName: string;
  email: string;
  /** `null` for a caretaker invite, which has no ownership question. */
  ownershipType: OwnershipType | null;
}

interface RegistrationDraftState {
  /** The accepted invite: `PLM-4K7Q`. */
  inviteCode: string | null;
  invite: InvitePreview | null;
  details: RegistrationDetails | null;
  /** The open code challenge of 105, with the masked number it went to. */
  challenge: Schema<"AuthOtpChallenge"> | null;
  /** Proof of the verified phone; needed once, by `signup/complete`. */
  signupToken: string | null;
}

interface RegistrationDraftActions {
  acceptInvite: (inviteCode: string, invite: InvitePreview) => void;
  saveDetails: (
    details: RegistrationDetails,
    challenge: Schema<"AuthOtpChallenge">,
  ) => void;
  setSignupToken: (signupToken: string) => void;
  reset: () => void;
}

const EMPTY_REGISTRATION_DRAFT: RegistrationDraftState = {
  inviteCode: null,
  invite: null,
  details: null,
  challenge: null,
  signupToken: null,
};

/**
 * The registration in progress (104 → 106). Memory only, never persisted:
 * it is cleared on completion, on leaving the registration stack and after
 * ten minutes in the background (ARCHITECTURE section 6).
 */
export const useRegistrationDraftStore = create<
  RegistrationDraftState & RegistrationDraftActions
>()((setState) => ({
  ...EMPTY_REGISTRATION_DRAFT,
  acceptInvite(inviteCode, invite) {
    setState({ ...EMPTY_REGISTRATION_DRAFT, inviteCode, invite });
  },
  saveDetails(details, challenge) {
    setState({ details, challenge, signupToken: null });
  },
  setSignupToken(signupToken) {
    setState({ signupToken });
  },
  reset() {
    setState(EMPTY_REGISTRATION_DRAFT);
  },
}));

/**
 * `open`: a link started the app; show the invite (103) as soon as the
 * signed-out screens are up, or above the main app for a restored session. `acceptAfterSignIn`: the user already has an account
 * and signs in to accept the invite on it.
 */
export type PendingInviteIntent = "open" | "acceptAfterSignIn";

interface PendingInviteState {
  inviteCode: string | null;
  intent: PendingInviteIntent | null;
  hold: (inviteCode: string, intent: PendingInviteIntent) => void;
  clear: () => void;
}

/** An invite code that is waiting for its moment. Outlives the registration stack. */
export const usePendingInviteStore = create<PendingInviteState>()(
  (setState) => ({
    inviteCode: null,
    intent: null,
    hold(inviteCode, intent) {
      setState({ inviteCode, intent });
    },
    clear() {
      setState({ inviteCode: null, intent: null });
    },
  }),
);

interface VerifiedIdentityState {
  /** The legal name the provider returned, for the payout name match (109). */
  legalName: string | null;
  method: Schema<"LandlordKycRequest">["method"] | null;
  remember: (
    legalName: string,
    method: Schema<"LandlordKycRequest">["method"],
  ) => void;
  clear: () => void;
}

/**
 * The result of the identity check of this run of the app. Memory only; the
 * identity number itself is never kept anywhere (SYSTEM_DESIGN 4.3).
 */
export const useVerifiedIdentityStore = create<VerifiedIdentityState>()(
  (setState) => ({
    legalName: null,
    method: null,
    remember(legalName, method) {
      setState({ legalName, method });
    },
    clear() {
      setState({ legalName: null, method: null });
    },
  }),
);
