/** 202 · Settings — Invite team member (WebInviteTeam.dc.html) */
import {
  formatNationalPhoneInput,
  normalizeNigerianPhone,
} from "@gatepass/core";
import { useFormik } from "formik";
import type { TeamMember, TeamRole } from "@/api/interfaces/team";
import { inviteTeamMemberApi } from "@/api/team";
import { useRequest } from "@/components/hooks/use-request";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { INVITE_ROLE_OPTIONS, inviteTeamMemberSchema } from "@/schema/team";
import { fieldErrorsOf } from "@/utils/functions/api-error";
import { track } from "@/utils/functions/track";

const FORM_ID = "invite-team-member-form";

interface InviteFormValues {
  fullName: string;
  email: string;
  phone: string;
  role: TeamRole | "";
}

const INITIAL_VALUES: InviteFormValues = {
  fullName: "",
  email: "",
  phone: "",
  // The design opens with the first card, Front desk, chosen.
  role: "FRONT_DESK",
};

interface InviteTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onInvited: (invitedMember: TeamMember) => void;
}

/**
 * `?modal=invite`: name, work email, phone for the sign-in codes and a
 * role. Estate manager is not offered here; a manager is made by changing
 * a member's role.
 */
const InviteTeamModal = ({
  isOpen,
  onClose,
  onInvited,
}: InviteTeamModalProps) => {
  const inviteRequest = useRequest(inviteTeamMemberApi);

  const formik = useFormik<InviteFormValues>({
    initialValues: INITIAL_VALUES,
    validationSchema: inviteTeamMemberSchema,
    async onSubmit(values, formikHelpers) {
      const validInvite = inviteTeamMemberSchema.cast(values);
      const phone = normalizeNigerianPhone(values.phone);
      if (phone === null || values.role === "") {
        return;
      }

      const [invitedMember, error] = await inviteRequest.makeRequest({
        fullName: validInvite.fullName,
        email: validInvite.email,
        phone,
        role: values.role,
      });

      if (error) {
        if (error.code === "TEAM_EMAIL_IN_USE") {
          formikHelpers.setFieldError(
            "email",
            "Someone on the team already uses this email.",
          );
          return;
        }
        if (error.code === "PHONE_IN_USE") {
          formikHelpers.setFieldError(
            "phone",
            "Another Gatepass account already uses this phone.",
          );
          return;
        }
        if (error.code === "VALIDATION_FAILED") {
          formikHelpers.setErrors(fieldErrorsOf(error));
          return;
        }
        NotifyError(error.message);
        return;
      }

      track("team_member_invited", { role: values.role });
      NotifySuccess(`Invite sent to ${invitedMember.email}`);
      formikHelpers.resetForm();
      onInvited(invitedMember);
    },
  });

  function closeModal() {
    formik.resetForm();
    onClose();
  }

  function errorOf(fieldName: keyof InviteFormValues) {
    return formik.touched[fieldName] ? formik.errors[fieldName] : undefined;
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title="Invite someone to the console"
      description="They get an email to set a password. Two-step sign-in is required."
      dimensions="xl"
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
            isLoading={inviteRequest.isLoading}
            disabled={!(formik.isValid && formik.dirty)}
          >
            Send invite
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
        <Input
          id="invite-full-name"
          type="text"
          label="Full name"
          dimension="md"
          autoComplete="off"
          isRequired
          {...formik.getFieldProps("fullName")}
          error={errorOf("fullName")}
        />
        <Input
          id="invite-email"
          type="email"
          label="Work email"
          dimension="md"
          autoComplete="off"
          isRequired
          {...formik.getFieldProps("email")}
          error={errorOf("email")}
        />
        <Input
          id="invite-phone"
          type="tel"
          label="Phone"
          dimension="md"
          prefix="+234"
          inputMode="tel"
          autoComplete="off"
          isRequired
          helperText="For two-step sign-in codes"
          {...formik.getFieldProps("phone")}
          onChange={(changeEvent) =>
            void formik.setFieldValue(
              "phone",
              formatNationalPhoneInput(changeEvent.target.value),
            )
          }
          error={errorOf("phone")}
        />
        <RadioCardGroup
          label="Role"
          isRequired
          value={formik.values.role}
          onChange={(role) => void formik.setFieldValue("role", role)}
          options={INVITE_ROLE_OPTIONS}
          error={formik.submitCount > 0 ? formik.errors.role : undefined}
        />
      </form>
    </Modal>
  );
};

export default InviteTeamModal;
