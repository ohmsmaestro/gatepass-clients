import { useApiClient } from "@gatepass/mobile-shell";
import { readDeviceInfo } from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";
import { useSessionEntry } from "../../auth";

/**
 * Step 1 of 10: `POST /auth/signup/start` sends the code to the invited
 * number. Throws `INVITE_PHONE_MISMATCH`, `PHONE_IN_USE`, `INVITE_EXPIRED`
 * or `INVITE_NOT_FOUND` as `AppError`.
 */
export function useStartSignup() {
  const apiClient = useApiClient();
  return useMutation({
    mutationFn: async (input: { inviteCode: string; phone: string }) => {
      const { data: challenge } = await apiClient.POST("/auth/signup/start", {
        body: input,
      });
      if (!challenge) {
        throw new Error("The sign-up answer was empty.");
      }
      return challenge;
    },
  });
}

/**
 * 11: `POST /auth/signup/complete` creates the account with its password
 * and the Terms and Privacy consents, then starts the session. A new
 * account has no PIN, so the root navigator opens Create PIN next.
 */
export function useCompleteSignup() {
  const apiClient = useApiClient();
  const enterSession = useSessionEntry();
  return useMutation({
    mutationFn: async (input: { signupToken: string; password: string }) => {
      const device = await readDeviceInfo();
      const { data: authSession } = await apiClient.POST(
        "/auth/signup/complete",
        {
          body: {
            signupToken: input.signupToken,
            password: input.password,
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
