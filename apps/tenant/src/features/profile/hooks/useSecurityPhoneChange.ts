import { type AppError } from "@gatepass/api-client";
import { ONE_TIME_CODE_LENGTH } from "@gatepass/core";
import {
  type OtpChannel,
  useApiClient,
  useDevicePreferencesStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useCountdown } from "@gatepass/mobile-ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { analytics } from "../../../lib/analytics";
import { afterAccountChanged } from "../../../data/invalidate";
import { toAppError } from "../../../lib/errors";
import { sendWithStepUp } from "../../../lib/stepUp";
import {
  confirmPhoneChange,
  resendPhoneChangeCode,
  startPhoneChange,
} from "../api/securityApi";

/** The platform does not say when a new code may be asked for; a minute, as designed ("Resend in 0:52"). */
const RESEND_WAIT_MILLISECONDS = 60_000;

interface OpenPhoneChange {
  challengeId: string;
  /** The new number, E.164. */
  newPhone: string;
  /** Time from which "Resend code" is active. */
  resendAt: number;
}

/**
 * Both steps of 55 · Change phone number. `start` asks for the app PIN
 * (purpose `PHONE_CHANGE`) and sends a code to the new number
 * (`POST /auth/phone/change`); `otp` then drives the six boxes against
 * `POST /auth/phone/change/confirm` and `POST /auth/otp/resend`, in the
 * shape `CodeEntry` takes. On success the session and the number
 * remembered on the phone carry the new number before `onChanged` runs.
 */
export function usePhoneChange(onChanged: (newPhone: string) => void) {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [openChange, setOpenChange] = useState<OpenPhoneChange | null>(null);
  const [code, setCodeValue] = useState("");
  const [codeError, setCodeError] = useState<AppError | null>(null);
  const secondsLeft = useCountdown(openChange?.resendAt ?? null);

  const startMutation = useMutation({
    mutationFn: async (newPhone: string) => {
      const challengeId = await sendWithStepUp(
        { purpose: "PHONE_CHANGE" },
        (stepUpToken) => startPhoneChange(apiClient, newPhone, stepUpToken),
      );
      return { challengeId, newPhone };
    },
    onSuccess({ challengeId, newPhone }) {
      setCodeValue("");
      setCodeError(null);
      setOpenChange({
        challengeId,
        newPhone,
        resendAt: Date.now() + RESEND_WAIT_MILLISECONDS,
      });
    },
  });

  const verifyMutation = useMutation({
    mutationFn: async (enteredCode: string) => {
      if (openChange === null) {
        throw new Error("There is no phone change to confirm.");
      }
      const user = await confirmPhoneChange(
        apiClient,
        openChange.challengeId,
        enteredCode,
      );
      useSessionStore.getState().setUser(user);
      await useDevicePreferencesStore
        .getState()
        .update({ rememberedPhone: user.phone ?? openChange.newPhone });
      return user.phone ?? openChange.newPhone;
    },
    onMutate: () => setCodeError(null),
    onError(thrownValue) {
      setCodeError(toAppError(thrownValue));
      // A wrong or expired code is typed again from the first box.
      setCodeValue("");
    },
    onSuccess(newPhone) {
      analytics.track("phone_changed");
      void afterAccountChanged(queryClient);
      onChanged(newPhone);
    },
  });

  const resendMutation = useMutation({
    mutationFn: async (channel: OtpChannel) => {
      if (openChange === null) {
        return undefined;
      }
      return resendPhoneChangeCode(apiClient, openChange.challengeId, channel);
    },
    onMutate() {
      setCodeError(null);
      setCodeValue("");
    },
    onSuccess(resendAt) {
      const resendTime = resendAt === undefined ? Number.NaN : Date.parse(resendAt);
      setOpenChange((currentChange) =>
        currentChange === null
          ? null
          : {
              ...currentChange,
              resendAt: Number.isNaN(resendTime)
                ? Date.now() + RESEND_WAIT_MILLISECONDS
                : resendTime,
            },
      );
    },
    onError(thrownValue) {
      const resendError = toAppError(thrownValue);
      const serverResendAt = resendError.textDetail("resendAt");
      const serverResendTime =
        serverResendAt === undefined ? Number.NaN : Date.parse(serverResendAt);
      if (
        resendError.code === "OTP_RESEND_TOO_SOON" &&
        !Number.isNaN(serverResendTime)
      ) {
        // The timer on the phone had drifted; follow the platform's.
        setOpenChange((currentChange) =>
          currentChange === null
            ? null
            : { ...currentChange, resendAt: serverResendTime },
        );
        return;
      }
      setCodeError(resendError);
    },
  });

  const setCode = useCallback((enteredCode: string) => {
    setCodeValue(enteredCode);
    if (enteredCode.length > 0) {
      setCodeError(null);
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
    /** Step 1: asks for the PIN, then sends the code. */
    start: startMutation.mutate,
    isStarting: startMutation.isPending,
    /** The new number once its code is on the way; `null` on step 1. */
    pendingPhone: openChange?.newPhone ?? null,
    /** Back on step 2: returns to step 1 with the number kept. */
    backToNumber: () => setOpenChange(null),
    otp: {
      code,
      setCode,
      isCodeComplete: code.length === ONE_TIME_CODE_LENGTH,
      verify,
      isVerifying,
      resend: resendMutation.mutate,
      isResending: resendMutation.isPending,
      secondsLeft,
      error: codeError,
    },
  };
}
