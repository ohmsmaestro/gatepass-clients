import { useApiClient } from "@gatepass/mobile-shell";
import { readDeviceInfo } from "@gatepass/mobile-shell/native";
import { AppError } from "@gatepass/api-client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { useSessionEntry } from "../../auth/shared";
import { prepareDevicePassKey } from "../../passes/shared";
import {
  forgetSignupDocuments,
  readSignupDocumentVersions,
} from "../../privacy";

/**
 * Whether the platform refused sign-up because the Terms or the Privacy
 * notice changed after the person read them: `422 VALIDATION_FAILED` with
 * a `version` field whose issue is `OUTDATED`.
 */
export function isLegalVersionOutdated(signupError: AppError): boolean {
  return (
    signupError.code === "VALIDATION_FAILED" &&
    signupError.details.some(
      (errorDetail) =>
        errorDetail.issue === "OUTDATED" &&
        (errorDetail.field ?? "").endsWith("version"),
    )
  );
}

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
      analytics.track("signup_step_completed", { step: "phone" });
      return challenge;
    },
  });
}

/**
 * 11: `POST /auth/signup/complete` creates the account with its password
 * and the Terms and Privacy consents, then starts the session. A new
 * account has no PIN, so the root navigator opens Create PIN next.
 *
 * The consents say what the tick box said and carry the `version` of the
 * document the person could read (`GET /auth/legal/{type}`). Throws
 * `CONSENT_REQUIRED` when either is missing, and `VALIDATION_FAILED`
 * (`version`, `OUTDATED`) when a document changed meanwhile: the cached
 * documents are then dropped so the new text is read before agreeing.
 */
export function useCompleteSignup() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const enterSession = useSessionEntry();
  return useMutation({
    mutationFn: async (input: {
      signupToken: string;
      password: string;
      /** The "I agree to the Terms and Privacy notice" tick. */
      hasAgreedToTermsAndPrivacy: boolean;
    }) => {
      const device = await readDeviceInfo();
      const versions = await readSignupDocumentVersions(apiClient, queryClient);
      const { data: authSession } = await apiClient
        .POST(
          "/auth/signup/complete",
          {
            body: {
              signupToken: input.signupToken,
              password: input.password,
              consents: [
                {
                  type: "TERMS",
                  granted: input.hasAgreedToTermsAndPrivacy,
                  ...(versions.TERMS === undefined
                    ? {}
                    : { version: versions.TERMS }),
                },
                {
                  type: "PRIVACY",
                  granted: input.hasAgreedToTermsAndPrivacy,
                  ...(versions.PRIVACY === undefined
                    ? {}
                    : { version: versions.PRIVACY }),
                },
              ],
              device,
            },
          },
        )
        .catch(async (thrownValue: unknown) => {
          if (
            thrownValue instanceof AppError &&
            isLegalVersionOutdated(thrownValue)
          ) {
            await forgetSignupDocuments(queryClient);
          }
          throw thrownValue;
        });
      if (!authSession) {
        throw new Error("The sign-up answer was empty.");
      }
      await enterSession(authSession, { pinSet: false });
      analytics.track("signup_step_completed", { step: "password" });
      // The phone's pass-signing key is made as soon as the account exists
      // (TEN-132). It is registered once the account has a home; making it
      // never fails the sign-up, and Create PIN makes it if this did not.
      await prepareDevicePassKey().catch(() => undefined);
    },
  });
}
