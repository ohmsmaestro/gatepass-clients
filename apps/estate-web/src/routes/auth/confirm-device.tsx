/** 151 · Confirm it's you (WebNewDevice.dc.html) */
import { LockClosedIcon } from "@heroicons/react/24/outline";
import { formatCountdown } from "@gatepass/core";
import { useFormik } from "formik";
import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { resendOtpApi, verifyOtpApi } from "@/api/auth";
import type { ApiError } from "@/api/client/request";
import type { OtpResendChannel } from "@/api/interfaces/auth";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import { IconTile } from "@/components/auth/auth-marks";
import type {
  ConfirmDeviceLocationState,
  SignInLocationState,
} from "@/components/auth/auth-navigation-state";
import { useLocationState } from "@/components/auth/auth-navigation-state";
import BackToSignIn from "@/components/auth/back-to-sign-in";
import { useCountdown } from "@/components/hooks/use-countdown";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import Checkbox from "@/components/ui/checkbox";
import { OtpInput } from "@/components/ui/otp-input";
import { TextButton } from "@/components/ui/text-link";
import AuthContext from "@/context/auth-context";
import { ONE_TIME_CODE_LENGTH, confirmDeviceSchema } from "@/schema/auth";
import {
  rateLimitMessage,
  readErrorText,
  triesLeftSentence,
} from "@/utils/functions/api-error";
import { serverNow } from "@/utils/functions/dates";
import { SIGN_IN_PATH } from "@/utils/functions/navigation";
import { track } from "@/utils/functions/track";

/**
 * The countdown runs to the platform's `resendAt`: the one of the sign-in
 * challenge first, then the one of every resend. This interval is used only
 * when an answer carries no readable time.
 */
const RESEND_INTERVAL_MILLISECONDS = 60_000;
/** How long "Calling +234 809 ••• 2200…" replaces "Call me instead". */
const CALLING_NOTICE_MILLISECONDS = 30_000;
const CODE_ERROR_ID = "code-error";

function resendTimeFrom(resendAtText: string | null | undefined): number {
  const resendAt = resendAtText ? Date.parse(resendAtText) : NaN;
  return Number.isNaN(resendAt)
    ? serverNow() + RESEND_INTERVAL_MILLISECONDS
    : resendAt;
}

const ConfirmDevice = () => {
  const challenge = useLocationState<ConfirmDeviceLocationState>("challengeId");

  // Opened directly, without a sign-in in progress.
  if (challenge === null) {
    return <Navigate to={SIGN_IN_PATH} replace />;
  }

  return <ConfirmDeviceForm challenge={challenge} />;
};

interface ConfirmDeviceFormProps {
  challenge: ConfirmDeviceLocationState;
}

const ConfirmDeviceForm = ({ challenge }: ConfirmDeviceFormProps) => {
  useDocumentTitle("Confirm it’s you");
  const navigate = useNavigate();
  const { login, beginSecondStep, endSecondStep } = AuthContext.useContainer();
  const verifyRequest = useRequest(verifyOtpApi);

  // The session is in its second step for as long as this page is open.
  useEffect(() => {
    beginSecondStep();
    return endSecondStep;
  }, [beginSecondStep, endSecondStep]);
  const resendRequest = useRequest(resendOtpApi);

  const [resendAt, setResendAt] = useState<number | null>(() =>
    resendTimeFrom(challenge.resendAt),
  );
  const [callingUntil, setCallingUntil] = useState<number | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isShaking, setIsShaking] = useState(false);
  const resendSecondsLeft = useCountdown(resendAt);
  const callingSecondsLeft = useCountdown(callingUntil);
  const lastSubmittedCode = useRef("");
  /** The channel of the latest resend; unknown for the first code. */
  const lastResendChannel = useRef<OtpResendChannel>();

  function showVerifyError(error: ApiError) {
    switch (error.code) {
      case "OTP_INVALID":
        void formik.setFieldValue("code", "");
        setIsShaking(true);
        setCodeError(`That code isn’t right.${triesLeftSentence(error)}`);
        return;
      case "OTP_EXPIRED":
        void formik.setFieldValue("code", "");
        setResendAt(null);
        setCodeError("That code has expired. Send a new one.");
        return;
      case "OTP_ATTEMPTS_EXCEEDED": {
        const signInState: SignInLocationState = {
          notice: "code-attempts-exceeded",
        };
        navigate(SIGN_IN_PATH, { replace: true, state: signInState });
        return;
      }
      case "RATE_LIMITED":
        NotifyError(rateLimitMessage(error));
        return;
      default:
        NotifyError(error.message);
    }
  }

  const formik = useFormik({
    initialValues: { code: "", trustDevice: true },
    validationSchema: confirmDeviceSchema,
    async onSubmit(values) {
      setCodeError(null);
      track("signin_submitted", {
        trusted: values.trustDevice,
        channel: lastResendChannel.current,
      });
      const [, error] = await verifyRequest.makeRequest({
        challengeId: challenge.challengeId,
        code: values.code,
        trustDevice: values.trustDevice,
      });
      if (error) {
        track("signin_failed", {
          trusted: values.trustDevice,
          channel: lastResendChannel.current,
          code: error.code,
        });
        showVerifyError(error);
        return;
      }
      const hasSession = await login(challenge.nextPath ?? undefined);
      if (!hasSession) {
        NotifyError("We couldn’t open your session. Sign in again.");
        navigate(SIGN_IN_PATH, { replace: true });
        return;
      }
      track("signin_succeeded", {
        trusted: values.trustDevice,
        channel: lastResendChannel.current,
      });
    },
  });

  // The sixth digit sends the code; each complete code is sent once.
  const { code: enteredCode } = formik.values;
  const { submitForm, isSubmitting } = formik;
  useEffect(() => {
    if (enteredCode.length < ONE_TIME_CODE_LENGTH) {
      lastSubmittedCode.current = "";
      return;
    }
    if (enteredCode !== lastSubmittedCode.current && !isSubmitting) {
      lastSubmittedCode.current = enteredCode;
      void submitForm();
    }
  }, [enteredCode, isSubmitting, submitForm]);

  async function sendCodeAgain(channel: OtpResendChannel) {
    const [resendResponse, error] = await resendRequest.makeRequest({
      challengeId: challenge.challengeId,
      channel,
    });
    if (error) {
      if (error.code === "OTP_RESEND_TOO_SOON") {
        setResendAt(resendTimeFrom(readErrorText(error, "resendAt")));
      }
      NotifyError(
        error.code === "RATE_LIMITED" ? rateLimitMessage(error) : error.message,
      );
      return;
    }
    lastResendChannel.current = channel;
    setResendAt(resendTimeFrom(resendResponse.resendAt));
    setCodeError(null);
    if (channel === "VOICE") {
      setCallingUntil(serverNow() + CALLING_NOTICE_MILLISECONDS);
      return;
    }
    void formik.setFieldValue("code", "");
    NotifySuccess("We sent a new code.");
  }

  const isCodeComplete = enteredCode.length === ONE_TIME_CODE_LENGTH;

  return (
    <AuthColumn>
      <BackToSignIn />
      <IconTile icon={LockClosedIcon} />
      <AuthHeading title="Confirm it’s you">
        This is a new computer. We sent a 6-digit code to{" "}
        <span className="whitespace-nowrap">{challenge.destinationMasked}</span>
        .
      </AuthHeading>

      <form
        onSubmit={formik.handleSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        <div>
          <OtpInput
            id="code"
            label="6-digit code"
            length={ONE_TIME_CODE_LENGTH}
            value={enteredCode}
            onChange={(code) => {
              setCodeError(null);
              void formik.setFieldValue("code", code);
            }}
            hasError={codeError !== null}
            disabled={isSubmitting}
            isShaking={isShaking}
            onShakeEnd={() => setIsShaking(false)}
            describedBy={codeError ? CODE_ERROR_ID : undefined}
            autoFocus
          />
          {codeError ? (
            <p
              id={CODE_ERROR_ID}
              role="alert"
              className="mt-2 text-sm text-danger-fg"
            >
              {codeError}
            </p>
          ) : null}
        </div>

        <p className="text-base text-content-secondary">
          Didn’t get it?{" "}
          {resendSecondsLeft > 0 ? (
            <span className="font-semibold tabular-nums text-content">
              Resend in {formatCountdown(resendSecondsLeft)}
            </span>
          ) : (
            <TextButton
              onClick={() => void sendCodeAgain("SMS")}
              disabled={resendRequest.isLoading}
            >
              Resend code
            </TextButton>
          )}
          {" · "}
          {callingSecondsLeft > 0 ? (
            <span className="text-content" role="status">
              Calling{" "}
              <span className="whitespace-nowrap">
                {challenge.destinationMasked}
              </span>
              …
            </span>
          ) : (
            <TextButton
              onClick={() => void sendCodeAgain("VOICE")}
              disabled={resendRequest.isLoading}
            >
              Call me instead
            </TextButton>
          )}
        </p>

        <Checkbox
          id="trustDevice"
          label="Trust this computer for 30 days"
          {...formik.getFieldProps({ name: "trustDevice", type: "checkbox" })}
        />

        <Button
          type="submit"
          variant="primary"
          dimension="md"
          isBlock
          isLoading={isSubmitting}
          disabled={!isCodeComplete}
        >
          Continue
        </Button>
      </form>
    </AuthColumn>
  );
};

export default ConfirmDevice;
