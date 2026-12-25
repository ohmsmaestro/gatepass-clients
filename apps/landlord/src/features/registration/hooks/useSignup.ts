import { useApiClient } from "@gatepass/mobile-shell";
import { readDeviceInfo } from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";
import type { RegistrationDetails } from "../../../shared/bootstrap/registrationDraft";
import { useSessionEntry } from "../../auth";

/**
 * 104 "Continue": `POST /auth/signup/start` with the invite code only. The
 * platform texts the code to the invite's own number and answers with the
 * masked destination (D-47); the app never sends or learns the number.
 * Throws `PHONE_IN_USE`, `INVITE_PHONE_MISMATCH`, `INVITE_EXPIRED` or
 * `INVITE_NOT_FOUND` as `AppError`.
 */
export function useStartSignup() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (inviteCode: string) => {
      const { data: challenge } = await apiClient.POST("/auth/signup/start", {
        body: { inviteCode },
      });
      if (!challenge) {
        throw new Error("The sign-up answer was empty.");
      }
      return challenge;
    },
  });
}

interface CompleteSignupInput {
  signupToken: string;
  password: string;
  details: RegistrationDetails;
}

/**
 * 106 "Continue": `POST /auth/signup/complete` creates the account with the
 * names from 104, the password and the Terms and Privacy consents, then
 * starts the session. A new account has no PIN, so the root navigator opens
 * Create PIN next.
 */
export function useCompleteSignup() {
  const apiClient = useApiClient();
  const enterSession = useSessionEntry();
  return useMutation({
    mutationFn: async ({
      signupToken,
      password,
      details,
    }: CompleteSignupInput) => {
      const device = await readDeviceInfo();
      const { data: authSession } = await apiClient.POST(
        "/auth/signup/complete",
        {
          body: {
            signupToken,
            password,
            firstName: details.firstName,
            lastName: details.lastName,
            middleName:
              details.middleName.length > 0 ? details.middleName : undefined,
            email: details.email.length > 0 ? details.email : undefined,
            ownershipType: details.ownershipType ?? undefined,
            consents: [
              { type: "TERMS", granted: true },
              { type: "PRIVACY", granted: true },
            ],
            device,
          },
        },
      );
      if (!authSession) {
        throw new Error("The sign-up answer was empty.");
      }
      await enterSession(authSession, { pinSet: false });
    },
  });
}
