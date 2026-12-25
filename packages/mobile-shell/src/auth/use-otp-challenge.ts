import { type Schema, AppError } from "@gatepass/api-client";
import { ONE_TIME_CODE_LENGTH } from "@gatepass/core";
import { useCountdown } from "@gatepass/mobile-ui";
import { useMutation } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { useApiClient } from "../api/ApiProvider";

export type OtpChannel = Schema<"AuthOtpResendRequest">["channel"];
export type OtpVerifyResult = Schema<"AuthOtpVerifyResponse">;

/** The open challenge a code screen works on. */
export interface OtpChallenge {
  challengeId: string;
  /** ISO time from which a new code may be requested. */
  resendAt: string;
}

/** `NEW_DEVICE` challenges answer with a full session. */
export function isAuthSessionResult(
  result: OtpVerifyResult,
): result is Schema<"AuthSession"> {
  return "accessToken" in result && "refreshToken" in result;
}

/** `SIGNUP` challenges answer with a sign-up token. */
export function isSignupTokenResult(
  result: OtpVerifyResult,
): result is Schema<"AuthSignupTokenResponse"> {
  return "signupToken" in result;
}

/** `PASSWORD_RESET` challenges answer with a reset token. */
export function isResetTokenResult(
  result: OtpVerifyResult,
): result is Schema<"AuthResetTokenResponse"> {
  return "resetToken" in result;
}

interface UseOtpChallengeOptions {
  /** `null` while the screen has no challenge yet. */
  challenge: OtpChallenge | null;
  /** Remember this phone after a new-device check. */
  trustDevice?: boolean;
  onVerified: (result: OtpVerifyResult) => void | Promise<void>;
}

function toAppError(thrownValue: unknown): AppError {
  return thrownValue instanceof AppError
    ? thrownValue
    : new AppError({
        code: "UNEXPECTED_ERROR",
        message: "Something went wrong.",
        cause: thrownValue,
      });
}

/**
 * Everything a six-box code screen needs: the typed code, the verify call,
 * the resend countdown and resending by SMS or WhatsApp. Used by the
 * new-device check, password reset and sign-up.
 *
 * `error` is the platform's answer (`OTP_INVALID` with `triesLeft`,
 * `OTP_EXPIRED`, `OTP_ATTEMPTS_EXCEEDED`, …); the screen picks the words.
 */
export function useOtpChallenge({
  challenge,
  trustDevice,
  onVerified,
}: UseOtpChallengeOptions) {
  const apiClient = useApiClient();
  const [code, setCodeValue] = useState("");
  const [error, setError] = useState<AppError | null>(null);
  const [resendAtOverride, setResendAtOverride] = useState<string | null>(null);
  const [lastChannel, setLastChannel] = useState<OtpChannel>("SMS");

  const resendAt = resendAtOverride ?? challenge?.resendAt ?? null;
  const secondsLeft = useCountdown(
    resendAt === null ? null : new Date(resendAt).getTime(),
  );

  const verifyMutation = useMutation({
    mutationFn: async (enteredCode: string) => {
      if (challenge === null) {
        throw new AppError({
          code: "OTP_EXPIRED",
          message: "That code has expired.",
        });
      }
      const { data: verifyResult } = await apiClient.POST("/auth/otp/verify", {
        body: {
          challengeId: challenge.challengeId,
          code: enteredCode,
          trustDevice,
        },
      });
      if (!verifyResult) {
        throw new AppError({
          code: "UNEXPECTED_ERROR",
          message: "Something went wrong.",
        });
      }
      await onVerified(verifyResult);
    },
    onMutate: () => setError(null),
    onError: (thrownValue) => {
      setError(toAppError(thrownValue));
      // A wrong or expired code is typed again from the first box.
      setCodeValue("");
    },
  });

  const resendMutation = useMutation({
    mutationFn: async (channel: OtpChannel) => {
      if (challenge === null) {
        return;
      }
      const { data: resendResult } = await apiClient.POST("/auth/otp/resend", {
        body: { challengeId: challenge.challengeId, channel },
      });
      if (resendResult) {
        setResendAtOverride(resendResult.resendAt);
      }
      setLastChannel(channel);
    },
    onMutate: () => {
      setError(null);
      setCodeValue("");
    },
    onError: (thrownValue) => {
      const resendError = toAppError(thrownValue);
      const serverResendAt = resendError.textDetail("resendAt");
      if (resendError.code === "OTP_RESEND_TOO_SOON" && serverResendAt) {
        // The timer on the phone had drifted; follow the platform's.
        setResendAtOverride(serverResendAt);
        return;
      }
      setError(resendError);
    },
  });

  const setCode = useCallback((enteredCode: string) => {
    setCodeValue(enteredCode);
    if (enteredCode.length > 0) {
      setError(null);
    }
  }, []);

  const { mutate: startVerify, isPending: isVerifying } = verifyMutation;
  const verify = useCallback(
    (enteredCode: string) => {
      if (enteredCode.length === ONE_TIME_CODE_LENGTH && !isVerifying) {
        startVerify(enteredCode);
      }
    },
    [startVerify, isVerifying],
  );

  return {
    code,
    setCode,
    isCodeComplete: code.length === ONE_TIME_CODE_LENGTH,
    verify,
    isVerifying,
    resend: resendMutation.mutate,
    isResending: resendMutation.isPending,
    /** Whole seconds until "Resend code" becomes active. */
    secondsLeft,
    /** The channel the latest code went out on. */
    lastChannel,
    error,
  };
}
