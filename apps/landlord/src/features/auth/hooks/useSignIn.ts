import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { readDeviceInfo } from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";
import type { SignInFormValues } from "../model/signInForm";
import { useSessionEntry } from "./useSessionEntry";
import { analytics } from "../../../shared/analytics/analytics";
import { toAppError } from "../../../shared/api/errors";

export type SignInOutcome =
  /** Known device: the session is running. */
  | { kind: "signedIn" }
  /** New device: a code was sent; finish on the new-device code step. */
  | { kind: "newDevice"; challenge: Schema<"AuthOtpChallenge"> };

/**
 * `POST /auth/login`. `200` starts the session; `202` hands back the
 * new-device challenge. Errors reach the screen as `AppError`
 * (`AUTH_INVALID_CREDENTIALS`, `AUTH_ACCOUNT_LOCKED`, `NO_LANDLORD_ACCESS`,
 * network).
 */
export function useSignIn() {
  const apiClient = useApiClient();
  const enterSession = useSessionEntry();

  return useMutation({
    onMutate() {
      analytics.track("lnd_sign_in_submitted");
    },
    onSuccess(outcome) {
      // A new device is signed in only once its code is verified.
      if (outcome.kind === "signedIn") {
        analytics.track("lnd_sign_in_succeeded");
      }
    },
    onError(thrownValue) {
      analytics.track("lnd_sign_in_failed", {
        code: toAppError(thrownValue).code,
      });
    },
    mutationFn: async ({
      phone,
      password,
    }: SignInFormValues): Promise<SignInOutcome> => {
      const device = await readDeviceInfo();
      const { data: loginResult } = await apiClient.POST("/auth/login", {
        body: { phone, password, device },
      });
      if (loginResult && "accessToken" in loginResult) {
        await enterSession(loginResult);
        return { kind: "signedIn" };
      }
      if (loginResult) {
        return { kind: "newDevice", challenge: loginResult };
      }
      throw new Error("The sign-in answer was empty.");
    },
  });
}
