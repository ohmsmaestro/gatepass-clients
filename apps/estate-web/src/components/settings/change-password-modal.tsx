/** 204 · Settings — Change password (WebChangePassword.dc.html) */
import { CheckIcon } from "@heroicons/react/20/solid";
import { useFormik } from "formik";
import { useEffect, useState } from "react";
import { changePasswordApi } from "@/api/account";
import PasswordChecklist, {
  type PasswordChecklistRule,
  passwordRefusalMessage,
  rejectedPasswordRules,
} from "@/components/auth/password-checklist";
import PasswordInput from "@/components/auth/password-input";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { changePasswordSchema } from "@/schema/account";
import { rateLimitMessage } from "@/utils/functions/api-error";

const FORM_ID = "change-password-form";
const PASSWORD_RULES_ID = "change-password-rules";

interface ChangePasswordModalProps {
  isOpen: boolean;
  /** The signed-in user's email, for the browser's password manager. */
  email: string;
  onClose: () => void;
  /** The password was changed and the other sessions were signed out. */
  onChanged: () => void;
}

/**
 * `?modal=change-password`: current password, new password with the live
 * rule checklist, and its confirmation. This computer stays signed in; the
 * platform signs every other session out.
 */
const ChangePasswordModal = ({
  isOpen,
  email,
  onClose,
  onChanged,
}: ChangePasswordModalProps) => {
  const changePasswordRequest = useRequest(changePasswordApi);
  const [rejectedRules, setRejectedRules] = useState<PasswordChecklistRule[]>(
    [],
  );

  const formik = useFormik({
    initialValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
    validationSchema: changePasswordSchema,
    async onSubmit(values, formikHelpers) {
      const [, error] = await changePasswordRequest.makeRequest({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });

      if (error) {
        if (error.code === "AUTH_INVALID_CREDENTIALS") {
          formikHelpers.setFieldError(
            "currentPassword",
            "That’s not your current password.",
          );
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

      NotifySuccess("Password changed · other computers signed out");
      formikHelpers.resetForm();
      onChanged();
    },
  });

  const { newPassword, confirmPassword } = formik.values;
  useEffect(() => {
    setRejectedRules([]);
  }, [newPassword]);

  function closeModal() {
    formik.resetForm();
    setRejectedRules([]);
    onClose();
  }

  const isNewPasswordTouched = Boolean(formik.touched.newPassword);
  const hasNewPasswordError =
    rejectedRules.length > 0 ||
    (isNewPasswordTouched && Boolean(formik.errors.newPassword));
  const doPasswordsMatch =
    confirmPassword !== "" && confirmPassword === newPassword;

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Change password"
      description="You stay signed in here. Other computers are signed out."
      dimensions="lg500"
      footer={
        <>
          <Button variant="outline" dimension="md" onClick={closeModal}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={changePasswordRequest.isLoading}
            disabled={!(formik.isValid && formik.dirty)}
          >
            Change password
          </Button>
        </>
      }
    >
      <form
        id={FORM_ID}
        onSubmit={formik.handleSubmit}
        className="flex flex-col gap-4"
        noValidate
      >
        {/* Lets a password manager file the new password under the account. */}
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={email}
          readOnly
          hidden
        />
        <PasswordInput
          id="currentPassword"
          label="Current password"
          autoComplete="current-password"
          isRequired
          {...formik.getFieldProps("currentPassword")}
          error={
            formik.touched.currentPassword || formik.submitCount > 0
              ? formik.errors.currentPassword
              : undefined
          }
        />
        <PasswordInput
          id="newPassword"
          label="New password"
          autoComplete="new-password"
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
      </form>
    </Modal>
  );
};

export default ChangePasswordModal;
