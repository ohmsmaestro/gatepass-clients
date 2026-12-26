/** 154 · New password (WebNewPassword.dc.html) */
import { CheckIcon } from "@heroicons/react/20/solid";
import { useFormik } from "formik";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { setPasswordFromLinkApi } from "@/api/auth";
import type { ConsoleLink } from "@/api/interfaces/auth";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import type { PasswordChangedLocationState } from "@/components/auth/auth-navigation-state";
import ConsoleLinkGate, {
  isLinkEndedError,
  linkExpiredStateFor,
} from "@/components/auth/console-link-gate";
import PasswordChecklist, {
  type PasswordChecklistRule,
  passwordRefusalMessage,
  rejectedPasswordRules,
} from "@/components/auth/password-checklist";
import PasswordInput from "@/components/auth/password-input";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import AuthContext from "@/context/auth-context";
import { newPasswordSchema } from "@/schema/auth";
import { rateLimitMessage } from "@/utils/functions/api-error";
import { SIGN_IN_PATH } from "@/utils/functions/navigation";
import { track } from "@/utils/functions/track";

const PASSWORD_RULES_ID = "new-password-rules";

const ResetPassword = () => {
  const { token } = useParams();

  if (!token) {
    return <Navigate to={SIGN_IN_PATH} replace />;
  }

  return (
    <ConsoleLinkGate token={token} linkKind="reset">
      {(consoleLink) => (
        <NewPasswordForm token={token} consoleLink={consoleLink} />
      )}
    </ConsoleLinkGate>
  );
};

interface NewPasswordFormProps {
  token: string;
  consoleLink: ConsoleLink;
}

const NewPasswordForm = ({ token, consoleLink }: NewPasswordFormProps) => {
  useDocumentTitle("New password");
  const navigate = useNavigate();
  const { login } = AuthContext.useContainer();
  const setPasswordRequest = useRequest(setPasswordFromLinkApi);
  const [rejectedRules, setRejectedRules] = useState<PasswordChecklistRule[]>(
    [],
  );

  const formik = useFormik({
    initialValues: { newPassword: "", confirmPassword: "" },
    validationSchema: newPasswordSchema,
    async onSubmit(values) {
      const [passwordResponse, error] = await setPasswordRequest.makeRequest({
        token,
        newPassword: values.newPassword,
      });

      if (error) {
        if (isLinkEndedError(error)) {
          navigate("/link-expired", {
            replace: true,
            state: linkExpiredStateFor(error, "reset"),
          });
          return;
        }
        const serverRejectedRules = rejectedPasswordRules(error);
        if (serverRejectedRules.length > 0) {
          setRejectedRules(serverRejectedRules);
          return;
        }
        NotifyError(
          error.code === "RATE_LIMITED"
            ? rateLimitMessage(error)
            : passwordRefusalMessage(error),
        );
        return;
      }

      track("password_reset_completed");
      // A reset does not sign the user in: the flow ends at "Sign in".
      // Should the platform have set the session, open the console instead.
      if (passwordResponse.signedIn && (await login())) {
        return;
      }
      const passwordChangedState: PasswordChangedLocationState = {
        otherSessionsSignedOutCount:
          passwordResponse.otherSessionsSignedOutCount ?? 0,
      };
      navigate("/reset-password/done", {
        replace: true,
        state: passwordChangedState,
      });
    },
  });

  const { newPassword, confirmPassword } = formik.values;
  useEffect(() => {
    setRejectedRules([]);
  }, [newPassword]);

  const isNewPasswordTouched = Boolean(formik.touched.newPassword);
  const hasNewPasswordError =
    rejectedRules.length > 0 ||
    (isNewPasswordTouched && Boolean(formik.errors.newPassword));
  const doPasswordsMatch =
    confirmPassword !== "" && confirmPassword === newPassword;

  return (
    <AuthColumn>
      <AuthHeading title="Choose a new password">
        For <span className="break-all">{consoleLink.email}</span>. You’ll be
        signed out on other computers.
      </AuthHeading>

      <form
        onSubmit={formik.handleSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        {/* Lets a password manager file the new password under the account. */}
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={consoleLink.email}
          readOnly
          hidden
        />
        <PasswordInput
          id="newPassword"
          label="New password"
          autoComplete="new-password"
          autoFocus
          isRequired
          aria-describedby={PASSWORD_RULES_ID}
          {...formik.getFieldProps("newPassword")}
          variant={hasNewPasswordError ? "danger" : "primary"}
          error={
            isNewPasswordTouched && newPassword === ""
              ? formik.errors.newPassword
              : undefined
          }
        />
        <PasswordChecklist
          id={PASSWORD_RULES_ID}
          password={newPassword}
          isTouched={isNewPasswordTouched}
          rejectedRules={rejectedRules}
        />
        <Input
          id="confirmPassword"
          type="password"
          label="Confirm new password"
          dimension="md"
          autoComplete="new-password"
          isRequired
          {...formik.getFieldProps("confirmPassword")}
          error={
            formik.touched.confirmPassword
              ? formik.errors.confirmPassword
              : undefined
          }
          rightSlot={
            doPasswordsMatch
              ? () => (
                  <span className="inline-flex h-7 w-7 items-center justify-center text-success-strong">
                    <CheckIcon className="h-4 w-4" aria-hidden="true" />
                    <span className="sr-only">Passwords match</span>
                  </span>
                )
              : undefined
          }
        />
        <Button
          type="submit"
          variant="primary"
          dimension="md"
          isBlock
          isLoading={formik.isSubmitting}
          disabled={!(formik.isValid && formik.dirty)}
        >
          Save new password
        </Button>
      </form>
    </AuthColumn>
  );
};

export default ResetPassword;
