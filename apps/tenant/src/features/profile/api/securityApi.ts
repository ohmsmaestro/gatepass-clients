import type { GatepassApiClient, Schema } from "@gatepass/api-client";

/**
 * The account-security requests as plain functions over the typed client;
 * the hooks wrap them with the query cache. They belong to the account,
 * not to a home, and throw `AppError` when the platform refuses.
 */
export type SignedInDevice = Schema<"AuthDevice">;
export type PasswordChangeRequest = Schema<"AuthPasswordChangeRequest">;
export type AccountUser = Schema<"AuthUser">;

function requireAnswer<Answer>(answer: Answer | undefined, name: string): Answer {
  if (answer === undefined) {
    throw new Error(`The ${name} answer was empty.`);
  }
  return answer;
}

/** Every phone signed in to the account: `GET /auth/devices`. */
export async function fetchSignedInDevices(
  apiClient: GatepassApiClient,
): Promise<SignedInDevice[]> {
  const { data: devices } = await apiClient.GET("/auth/devices");
  return requireAnswer(devices, "devices");
}

/** "Sign out" on another phone: `DELETE /auth/devices/{id}`. */
export async function signOutDevice(
  apiClient: GatepassApiClient,
  deviceId: string,
): Promise<void> {
  await apiClient.DELETE("/auth/devices/{id}", {
    params: { path: { id: deviceId } },
  });
}

/**
 * "Update password": `POST /auth/password/change` with the single-use
 * `X-Step-Up-Token` (purpose `PASSWORD_CHANGE`). Throws
 * `AUTH_INVALID_CREDENTIALS`, `PASSWORD_POLICY`, `PASSWORD_REUSED`.
 */
export async function changePassword(
  apiClient: GatepassApiClient,
  request: PasswordChangeRequest,
  stepUpToken: string,
): Promise<void> {
  await apiClient.POST("/auth/password/change", {
    params: { header: { "X-Step-Up-Token": stepUpToken } },
    body: request,
  });
}

/**
 * "Send code": `POST /auth/phone/change` with the `X-Step-Up-Token`
 * (purpose `PHONE_CHANGE`); a code goes to the new number. Throws
 * `PHONE_IN_USE`. Resolves the challenge id.
 */
export async function startPhoneChange(
  apiClient: GatepassApiClient,
  newPhone: string,
  stepUpToken: string,
): Promise<string> {
  const { data: challenge } = await apiClient.POST("/auth/phone/change", {
    params: { header: { "X-Step-Up-Token": stepUpToken } },
    body: { newPhone },
  });
  return requireAnswer(challenge, "phone change").challengeId;
}

/**
 * "Verify new number": `POST /auth/phone/change/confirm`. Resolves the
 * user with the new phone. Throws `OTP_INVALID` (`triesLeft`),
 * `OTP_EXPIRED`, `OTP_ATTEMPTS_EXCEEDED`.
 */
export async function confirmPhoneChange(
  apiClient: GatepassApiClient,
  challengeId: string,
  code: string,
): Promise<AccountUser> {
  const { data: user } = await apiClient.POST("/auth/phone/change/confirm", {
    body: { challengeId, code },
  });
  return requireAnswer(user, "phone change confirm");
}

/** A new code for an open challenge: `POST /auth/otp/resend`. Resolves `resendAt`. */
export async function resendPhoneChangeCode(
  apiClient: GatepassApiClient,
  challengeId: string,
  channel: Schema<"AuthOtpResendRequest">["channel"],
): Promise<string | undefined> {
  const { data: resendResult } = await apiClient.POST("/auth/otp/resend", {
    body: { challengeId, channel },
  });
  return resendResult?.resendAt;
}
