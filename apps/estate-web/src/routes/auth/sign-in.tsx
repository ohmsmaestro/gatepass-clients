/** 150 · Sign in (WebSignIn.dc.html) */
import { useFormik } from "formik";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { consoleLoginApi } from "@/api/auth";
import type { ApiError } from "@/api/client/request";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import type {
  ConfirmDeviceLocationState,
  SignInLocationState,
} from "@/components/auth/auth-navigation-state";
import { useLocationState } from "@/components/auth/auth-navigation-state";
import PasswordInput from "@/components/auth/password-input";
import { useBlurAfterPointer } from "@/components/hooks/use-blur-after-pointer";
import { useCountdown } from "@/components/hooks/use-countdown";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Checkbox from "@/components/ui/checkbox";
import Input from "@/components/ui/input";
import { TextLink } from "@/components/ui/text-link";
import AuthContext from "@/context/auth-context";
import { signInSchema } from "@/schema/auth";
import {
  fieldErrorsOf,
  rateLimitMessage,
  readErrorText,
  triesLeftSentence,
} from "@/utils/functions/api-error";
import { formatTime } from "@/utils/functions/format";
import { serverNow } from "@/utils/functions/dates";
import { track } from "@/utils/functions/track";

/** A lock with no end time from the platform; the banner then names no time. */
interface AccountLock {
  /** Epoch milliseconds, or `null` when the platform sent no `lockedUntil`. */
  lockedUntil: number | null;
}

function accountLockFrom(error: ApiError): AccountLock {
  const lockedUntilText = readErrorText(error, "lockedUntil");
  const lockedUntil = lockedUntilText ? Date.parse(lockedUntilText) : NaN;
  return { lockedUntil: Number.isNaN(lockedUntil) ? null : lockedUntil };
}

const SignIn = () => {
  useDocumentTitle("Sign in");
  const navigate = useNavigate();
  const [searchParameters] = useSearchParams();
  const locationState = useLocationState<SignInLocationState>("notice");
  const { login } = AuthContext.useContainer();
  const loginRequest = useRequest(consoleLoginApi);
  // The email field is focused on arrival: a first click on "Forgot
  // password?" or "Register your estate" must not be lost to its blur error.
  const blurAfterPointer = useBlurAfterPointer();

  const nextPath = searchParameters.get("next");
  const wasSignedOut = searchParameters.get("reason") === "expired";

  const [credentialsError, setCredentialsError] = useState<string | null>(null);
  const [accountLock, setAccountLock] = useState<AccountLock | null>(null);
  const lockSecondsLeft = useCountdown(accountLock?.lockedUntil ?? null);
  // "Sign in" stays disabled until the lock's end time; the effect below
  // lifts the lock when that time passes.
  const isSignInBlocked =
    accountLock !== null && accountLock.lockedUntil !== null;

  function showSignInError(error: ApiError) {
    switch (error.code) {
      case "AUTH_INVALID_CREDENTIALS":
        setCredentialsError(
          `That email or password doesn’t match.${triesLeftSentence(error)}`,
        );
        return;
      case "AUTH_ACCOUNT_LOCKED":
        setAccountLock(accountLockFrom(error));
        return;
      case "VALIDATION_FAILED": {
        const fieldErrors = fieldErrorsOf(error);
        if (Object.keys(fieldErrors).length > 0) {
          formik.setErrors(fieldErrors);
          return;
        }
        NotifyError(error.message);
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
    initialValues: { email: "", password: "", rememberMe: true },
    validationSchema: signInSchema,
    async onSubmit(values) {
      setCredentialsError(null);
      setAccountLock(null);
      track("signin_submitted", { rememberMe: values.rememberMe });
      const credentials = signInSchema.cast(values);
      const [loginResponse, error] = await loginRequest.makeRequest({
        email: credentials.email,
        password: values.password,
        rememberMe: values.rememberMe,
      });
      if (error) {
        track("signin_failed", {
          rememberMe: values.rememberMe,
          code: error.code,
        });
        showSignInError(error);
        return;
      }

      // 202: a new computer. The code step finishes the sign-in.
      if ("challengeId" in loginResponse) {
        const confirmDeviceState: ConfirmDeviceLocationState = {
          challengeId: loginResponse.challengeId,
          destinationMasked: loginResponse.destinationMasked,
          resendAt: loginResponse.resendAt ?? null,
          nextPath,
        };
        track("signin_second_step_shown", {
          rememberMe: values.rememberMe,
          trusted: false,
        });
        navigate("/sign-in/confirm", { state: confirmDeviceState });
        return;
      }

      // 200: a trusted computer. The cookies are set; open the console.
      const hasSession = await login(nextPath ?? undefined);
      if (!hasSession) {
        NotifyError("We couldn’t open your session. Sign in again.");
        return;
      }
      track("signin_succeeded", {
        rememberMe: values.rememberMe,
        trusted: true,
      });
    },
  });

  const { email: enteredEmail, password: enteredPassword } = formik.values;
  useEffect(() => {
    setCredentialsError(null);
  }, [enteredEmail, enteredPassword]);

  // A lock that has run out is lifted, so the form can be sent again.
  useEffect(() => {
    if (
      accountLock !== null &&
      accountLock.lockedUntil !== null &&
      accountLock.lockedUntil <= serverNow()
    ) {
      setAccountLock(null);
    }
  }, [accountLock, lockSecondsLeft]);

  const emailError = formik.touched.email ? formik.errors.email : undefined;
  const passwordError =
    credentialsError ??
    (formik.touched.password ? formik.errors.password : undefined);

  return (
    <AuthColumn>
      <AuthHeading title="Sign in to your estate">
        For estate managers, security leads and accounts staff.
      </AuthHeading>

      {wasSignedOut ? (
        <Callout variant="info">
          You were signed out. Sign in to carry on.
        </Callout>
      ) : null}
      {locationState?.notice === "code-attempts-exceeded" ? (
        <Callout variant="warning">
          Too many wrong codes. Sign in again to get a new one.
        </Callout>
      ) : null}
      {accountLock !== null ? (
        <Callout variant="danger">
          {accountLock.lockedUntil === null
            ? "Too many tries. Try again later, or "
            : `Too many tries. Try again at ${formatTime(accountLock.lockedUntil)}, or `}
          <TextLink to="/forgot-password" className="!text-danger-fg underline">
            reset your password
          </TextLink>
          .
        </Callout>
      ) : null}

      <form
        onSubmit={formik.handleSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        <Input
          id="email"
          type="email"
          label="Work email"
          dimension="md"
          autoComplete="username"
          autoFocus
          isRequired
          {...formik.getFieldProps("email")}
          onBlur={blurAfterPointer(formik.handleBlur)}
          variant={credentialsError ? "danger" : "primary"}
          error={emailError}
        />
        <PasswordInput
          id="password"
          label="Password"
          autoComplete="current-password"
          isRequired
          {...formik.getFieldProps("password")}
          onBlur={blurAfterPointer(formik.handleBlur)}
          error={passwordError}
        />

        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Checkbox
            id="rememberMe"
            label="Keep me signed in for 30 days"
            {...formik.getFieldProps({ name: "rememberMe", type: "checkbox" })}
          />
          <TextLink to="/forgot-password" className="text-base">
            Forgot password?
          </TextLink>
        </div>

        <Button
          type="submit"
          variant="primary"
          dimension="md"
          isBlock
          isLoading={formik.isSubmitting}
          disabled={!(formik.isValid && formik.dirty) || isSignInBlocked}
        >
          Sign in
        </Button>
      </form>

      <div className="flex items-center gap-3" role="presentation">
        <span className="h-px flex-1 bg-line" />
        <span className="text-sm text-content-muted">New estate?</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <Button
        variant="outline"
        dimension="md"
        isBlock
        onClick={() => navigate("/register")}
      >
        Register your estate
      </Button>

      <p className="text-center text-sm text-content-muted">
        Landlords, tenants and guards use the Gatepass mobile app.
      </p>
    </AuthColumn>
  );
};

export default SignIn;
