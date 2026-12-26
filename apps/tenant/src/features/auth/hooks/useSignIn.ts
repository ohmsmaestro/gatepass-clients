import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { readDeviceInfo } from "@gatepass/mobile-shell/native";
import { useMutation } from "@tanstack/react-query";
import { analytics } from "../../../lib/analytics";
import { toAppError } from "../../../lib/errors";
import type { SignInFormValues } from "../model/signInForm";
import { useSessionEntry } from "./useSessionEntry";

export type SignInOutcome =
  /** Known device: the session is running. */
  | { kind: "signedIn" }
  /** New device: a code was sent; finish on 03 · Confirm it's you. */
  | { kind: "newDevice"; challenge: Schema<"AuthOtpChallenge"> };

/**
 * `POST /auth/login`. `200` starts the session; `202` hands back the
 * new-device challenge. Errors reach the screen as `AppError`
 * (`AUTH_INVALID_CREDENTIALS`, `AUTH_ACCOUNT_LOCKED`, network).
 */
export function useSignIn() {
  const apiClient = useApiClient();
  const enterSession = useSessionEntry();

  return useMutation({
    mutationFn: async ({
      phone,
      password,
    }: SignInFormValues): Promise<SignInOutcome> => {
      const device = await readDeviceInfo();
      analytics.track("sign_in_submitted", {});
      const { data: loginResult } = await apiClient
        .POST("/auth/login", { body: { phone, password, device } })
        .catch((thrownValue: unknown) => {
          const appError = toAppError(thrownValue);
          const triesLeft = appError.details.find(
            (errorDetail) => typeof errorDetail.triesLeft === "number",
          )?.triesLeft;
          analytics.track("sign_in_failed", {
            error_code: appError.code,
            tries_left: typeof triesLeft === "number" ? triesLeft : undefined,
          });
          throw thrownValue;
        });
      if (loginResult && "accessToken" in loginResult) {
        await enterSession(loginResult);
        analytics.track("sign_in_succeeded", { new_device: false });
        return { kind: "signedIn" };
      }
      if (loginResult) {
        // The code of 03 · Confirm it's you finishes this sign-in.
        return { kind: "newDevice", challenge: loginResult };
      }
      throw new Error("The sign-in answer was empty.");
    },
  });
}
