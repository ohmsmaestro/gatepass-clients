/** 158 · Set your password (WebSetPassword.dc.html) */
import { useFormik } from "formik";
import { useEffect, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { setPasswordFromLinkApi } from "@/api/auth";
import type { ConsoleLink } from "@/api/interfaces/auth";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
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
import SummaryCard, { type SummaryRow } from "@/components/auth/summary-card";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import AuthContext from "@/context/auth-context";
import { welcomePasswordSchema } from "@/schema/auth";
import { rateLimitMessage } from "@/utils/functions/api-error";
import { formatDayAndMonth } from "@/utils/functions/format";
import { SIGN_IN_PATH } from "@/utils/functions/navigation";
import { SETUP_PATH } from "@/utils/functions/setup";
import { roleLabel } from "@/utils/functions/status";

const PASSWORD_RULES_ID = "password-rules";

const Welcome = () => {
  const { token } = useParams();

  if (!token) {
    return <Navigate to={SIGN_IN_PATH} replace />;
  }

  return (
    <ConsoleLinkGate token={token} linkKind="welcome">
      {(consoleLink) =>
        consoleLink.purpose === "RESET" ? (
          <Navigate to={`/reset-password/${token}`} replace />
        ) : (
          <SetPasswordForm token={token} consoleLink={consoleLink} />
        )
      }
    </ConsoleLinkGate>
  );
};

interface SetPasswordFormProps {
  token: string;
  consoleLink: ConsoleLink;
}

const SetPasswordForm = ({ token, consoleLink }: SetPasswordFormProps) => {
  useDocumentTitle("Set your password");
  const navigate = useNavigate();
  const { login } = AuthContext.useContainer();
  const setPasswordRequest = useRequest(setPasswordFromLinkApi);
  const [rejectedRules, setRejectedRules] = useState<PasswordChecklistRule[]>(
    [],
  );

  const isEstateApproval = consoleLink.purpose === "ESTATE_APPROVED";
  const estateName = consoleLink.estateName ?? "Your estate";

  const formik = useFormik({
    initialValues: { password: "" },
    validationSchema: welcomePasswordSchema,
    async onSubmit(values) {
      const [passwordResponse, error] = await setPasswordRequest.makeRequest({
        token,
        newPassword: values.password,
      });

      if (error) {
        if (isLinkEndedError(error)) {
          navigate("/link-expired", {
            replace: true,
            state: linkExpiredStateFor(error, "welcome"),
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

      // Approval and invite links sign the user in on this response. A
      // newly approved estate opens on its set-up page (159); an invited
      // team member lands where the estate's checklist says.
      const hasSession =
        passwordResponse.signedIn &&
        (await login(isEstateApproval ? SETUP_PATH : undefined));
      if (!hasSession) {
        NotifySuccess("Password set. Sign in to open your console.");
        navigate(SIGN_IN_PATH, { replace: true });
      }
    },
  });

  const { password } = formik.values;
  useEffect(() => {
    setRejectedRules([]);
  }, [password]);

  const isPasswordTouched = Boolean(formik.touched.password);
  const hasPasswordError =
    rejectedRules.length > 0 ||
    (isPasswordTouched && Boolean(formik.errors.password));

  const summaryRows: SummaryRow[] = [
    {
      label: "Work email",
      value: <span className="break-all">{consoleLink.email}</span>,
    },
    ...(consoleLink.estateName
      ? [
          {
            label: "Estate",
            value: consoleLink.estateLocality
              ? `${consoleLink.estateName} · ${consoleLink.estateLocality}`
              : consoleLink.estateName,
          },
        ]
      : []),
    // An approval always makes the first estate manager; an invite names
    // the role the person was given.
    ...(!isEstateApproval && consoleLink.role
      ? [{ label: "Role", value: roleLabel(consoleLink.role) }]
      : []),
  ];

  return (
    <AuthColumn>
      {isEstateApproval ? (
        <StatusBadge
          status="APPROVED"
          tone="success"
          label={
            consoleLink.approvedAt
              ? `Approved · ${formatDayAndMonth(consoleLink.approvedAt)}`
              : "Approved"
          }
          hasDot
          className="self-start"
        />
      ) : null}
      <AuthHeading
        title={
          consoleLink.firstName
            ? `Welcome, ${consoleLink.firstName}`
            : "Welcome"
        }
      >
        {isEstateApproval
          ? `${estateName} is approved. Set a password to open your console.`
          : `You’ve been invited to ${estateName}. Set a password to open the console.`}
      </AuthHeading>

      <SummaryCard rows={summaryRows} />

      <form
        onSubmit={formik.handleSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        {/* Lets a password manager file the password under the account. */}
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={consoleLink.email}
          readOnly
          hidden
        />
        <PasswordInput
          id="password"
          label="Password"
          autoComplete="new-password"
          autoFocus
          isRequired
          aria-describedby={PASSWORD_RULES_ID}
          {...formik.getFieldProps("password")}
          variant={hasPasswordError ? "danger" : "primary"}
          error={
            isPasswordTouched && password === ""
              ? formik.errors.password
              : undefined
          }
        />
        <PasswordChecklist
          id={PASSWORD_RULES_ID}
          password={password}
          isTouched={isPasswordTouched}
          isFirstPassword
          rejectedRules={rejectedRules}
        />
        <Button
          type="submit"
          variant="primary"
          dimension="md"
          isBlock
          isLoading={formik.isSubmitting}
          disabled={!(formik.isValid && formik.dirty)}
        >
          Set password and continue
        </Button>
      </form>
    </AuthColumn>
  );
};

export default Welcome;
