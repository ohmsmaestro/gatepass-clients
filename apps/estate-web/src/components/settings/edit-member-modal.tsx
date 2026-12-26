/** not designed: "Edit Bayo Ojo", opened from 201 · Settings — Team & roles (WebTeam.dc.html) */
import { useFormik } from "formik";
import { useState } from "react";
import type { ApiError } from "@/api/client/request";
import type { TeamMember, TeamRole } from "@/api/interfaces/team";
import { removeTeamMemberApi, updateTeamMemberRoleApi } from "@/api/team";
import { useRequest } from "@/components/hooks/use-request";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { RadioCardGroup } from "@/components/ui/radio-card";
import { EDIT_ROLE_OPTIONS, editTeamMemberSchema } from "@/schema/team";
import {
  STALE_VERSION_MESSAGE,
  isStaleVersionError,
} from "@/utils/functions/conflict";
import { track } from "@/utils/functions/track";

const FORM_ID = "edit-team-member-form";

/** The words for the refusals the platform names (estate SYSTEM_DESIGN 14.1). */
function refusalMessageOf(error: ApiError): string {
  if (error.code === "CANNOT_CHANGE_OWN_ROLE") {
    return "You can’t change your own role.";
  }
  if (error.code === "LAST_ESTATE_MANAGER") {
    return "An estate needs at least one estate manager.";
  }
  return error.message;
}

function firstNameOf(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] ?? fullName;
}

interface EditMemberModalProps {
  isOpen: boolean;
  /** The member being edited; kept while the modal closes. */
  teamMember: TeamMember | null;
  onClose: () => void;
  /** The role was saved or the member removed: the team is read again. */
  onChanged: () => void;
  /** Someone else changed this member: the team is read again. */
  onStale: () => void;
}

/**
 * `?modal=edit&memberId=…`: change a member's role, or remove them from
 * the console after a confirmation.
 */
const EditMemberModal = ({
  isOpen,
  teamMember,
  onClose,
  onChanged,
  onStale,
}: EditMemberModalProps) => {
  const updateRoleRequest = useRequest(updateTeamMemberRoleApi);
  const removeMemberRequest = useRequest(removeTeamMemberApi);
  const [isConfirmingRemoval, setIsConfirmingRemoval] = useState(false);

  const formik = useFormik<{ role: TeamRole | "" }>({
    initialValues: { role: teamMember?.role ?? "" },
    enableReinitialize: true,
    validationSchema: editTeamMemberSchema,
    async onSubmit(values) {
      if (!teamMember || values.role === "") {
        return;
      }
      const [updatedMember, error] = await updateRoleRequest.makeRequest({
        memberId: teamMember.id,
        version: teamMember.version,
        role: values.role,
      });
      if (error) {
        if (isStaleVersionError(error)) {
          NotifyWarning(STALE_VERSION_MESSAGE);
          onStale();
          return;
        }
        NotifyError(refusalMessageOf(error));
        return;
      }
      track("team_member_role_changed", { role: values.role });
      NotifySuccess(`${updatedMember.name}’s role saved`);
      onChanged();
    },
  });

  function closeModal() {
    setIsConfirmingRemoval(false);
    formik.resetForm();
    onClose();
  }

  async function removeMember() {
    if (!teamMember) {
      return;
    }
    const [, error] = await removeMemberRequest.makeRequest(teamMember.id);
    if (error) {
      NotifyError(refusalMessageOf(error));
      return;
    }
    track("team_member_removed", { role: teamMember.role });
    NotifySuccess(`${teamMember.name} removed from the console`);
    setIsConfirmingRemoval(false);
    onChanged();
  }

  const memberName = teamMember?.name ?? "";
  const memberFirstName = firstNameOf(memberName);

  if (isConfirmingRemoval) {
    return (
      <Modal
        isOpen={isOpen}
        onClose={closeModal}
        title={`Remove ${memberName} from the console?`}
        description={`${memberFirstName} can no longer sign in. Their past actions stay in the activity log.`}
        dimensions="md"
        footer={
          <>
            <Button
              variant="outline"
              dimension="md"
              onClick={() => setIsConfirmingRemoval(false)}
            >
              Keep {memberFirstName}
            </Button>
            <Button
              variant="danger"
              dimension="md"
              isLoading={removeMemberRequest.isLoading}
              onClick={removeMember}
            >
              Remove
            </Button>
          </>
        }
      />
    );
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={closeModal}
      title={`Edit ${memberName}`}
      description={[teamMember?.email, teamMember?.phoneMasked]
        .filter(Boolean)
        .join(" · ")}
      dimensions="xl"
      footer={
        <>
          <Button
            variant="ghost-danger"
            dimension="md"
            className="mr-auto"
            onClick={() => setIsConfirmingRemoval(true)}
          >
            Remove from the console
          </Button>
          <Button variant="outline" dimension="md" onClick={closeModal}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={FORM_ID}
            variant="primary"
            dimension="md"
            isLoading={updateRoleRequest.isLoading}
            disabled={!(formik.isValid && formik.dirty)}
          >
            Save role
          </Button>
        </>
      }
    >
      <form id={FORM_ID} onSubmit={formik.handleSubmit} noValidate>
        <RadioCardGroup
          label="Role"
          isRequired
          value={formik.values.role}
          onChange={(role) => void formik.setFieldValue("role", role)}
          options={EDIT_ROLE_OPTIONS}
        />
      </form>
    </Modal>
  );
};

export default EditMemberModal;
