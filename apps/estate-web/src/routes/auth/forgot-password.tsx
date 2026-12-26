/** 152 · Reset password (WebForgot.dc.html) */
import { useFormik } from "formik";
import { useNavigate } from "react-router-dom";
import { consoleForgotPasswordApi } from "@/api/auth";
import AuthColumn from "@/components/auth/auth-column";
import AuthHeading from "@/components/auth/auth-heading";
import type { ForgotPasswordSentLocationState } from "@/components/auth/auth-navigation-state";
import BackToSignIn from "@/components/auth/back-to-sign-in";
import { useBlurAfterPointer } from "@/components/hooks/use-blur-after-pointer";
import { useDocumentTitle } from "@/components/hooks/use-document-title";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Callout } from "@/components/ui/callout";
import Input from "@/components/ui/input";
import { forgotPasswordSchema } from "@/schema/auth";
import { fieldErrorsOf, rateLimitMessage } from "@/utils/functions/api-error";
import { track } from "@/utils/functions/track";

const ForgotPassword = () => {
  useDocumentTitle("Reset password");
  const navigate = useNavigate();
  const forgotPasswordRequest = useRequest(consoleForgotPasswordApi);
  // A first click on "Back to sign in" must not be lost to the blur error.
  const blurAfterPointer = useBlurAfterPointer();

  const formik = useFormik({
    initialValues: { email: "" },
    validationSchema: forgotPasswordSchema,
    async onSubmit(values) {
      const { email } = forgotPasswordSchema.cast(values);
      const [, error] = await forgotPasswordRequest.makeRequest({ email });
      if (error) {
        const fieldErrors = fieldErrorsOf(error);
        if (
          error.code === "VALIDATION_FAILED" &&
          Object.keys(fieldErrors).length > 0
        ) {
          formik.setErrors(fieldErrors);
          return;
        }
        NotifyError(
          error.code === "RATE_LIMITED"
            ? rateLimitMessage(error)
            : error.message,
        );
        return;
      }
      track("password_reset_requested");
      // The answer is the same whether or not the email has an account.
      const sentState: ForgotPasswordSentLocationState = { email };
      navigate("/forgot-password/sent", { state: sentState });
    },
  });

  return (
    <AuthColumn>
      <BackToSignIn />
      <AuthHeading title="Reset your password">
        Enter your work email. We’ll send a link to choose a new password.
      </AuthHeading>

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
          error={formik.touched.email ? formik.errors.email : undefined}
        />
        <Button
          type="submit"
          variant="primary"
          dimension="md"
          isBlock
          isLoading={formik.isSubmitting}
          disabled={!(formik.isValid && formik.dirty)}
        >
          Send reset link
        </Button>
      </form>

      <Callout variant="info">
        Guards reset their PIN on the gate phone with a security lead. Landlords
        and tenants reset in the mobile app.
      </Callout>
    </AuthColumn>
  );
};

export default ForgotPassword;
