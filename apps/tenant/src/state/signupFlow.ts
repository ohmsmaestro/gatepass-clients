import type { Schema } from "@gatepass/api-client";
import { create } from "zustand";

export type InvitePreview = Schema<"PublicInvitePreview">;

interface SignupFlowState {
  /** The accepted invite: `PLM-4K7Q`. */
  inviteCode: string | null;
  invite: InvitePreview | null;
  /** E.164 number the code was sent to. */
  phone: string | null;
  challenge: { challengeId: string; resendAt: string } | null;
  /** Proof of the verified phone; needed once, by `signup/complete`. */
  signupToken: string | null;
}

interface SignupFlowActions {
  acceptInvite: (inviteCode: string, invite: InvitePreview) => void;
  startChallenge: (
    phone: string,
    challenge: { challengeId: string; resendAt: string },
  ) => void;
  setSignupToken: (signupToken: string) => void;
  reset: () => void;
}

const EMPTY_SIGNUP_FLOW: SignupFlowState = {
  inviteCode: null,
  invite: null,
  phone: null,
  challenge: null,
  signupToken: null,
};

/**
 * The sign-up in progress (07, 10, 11). Memory only, never persisted: when
 * the app is killed before the account exists, the flow restarts from the
 * invite code and the invite is still waiting.
 */
export const useSignupFlowStore = create<SignupFlowState & SignupFlowActions>()(
  (setState) => ({
    ...EMPTY_SIGNUP_FLOW,
    acceptInvite(inviteCode, invite) {
      setState({ ...EMPTY_SIGNUP_FLOW, inviteCode, invite });
    },
    startChallenge(phone, challenge) {
      setState({ phone, challenge, signupToken: null });
    },
    setSignupToken(signupToken) {
      setState({ signupToken });
    },
    reset() {
      setState(EMPTY_SIGNUP_FLOW);
    },
  }),
);
