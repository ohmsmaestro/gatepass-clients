/** 201 · Settings — Team & roles (WebTeam.dc.html) */
import { PlusIcon } from "@heroicons/react/20/solid";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { ApiError } from "@/api/client/request";
import type { TeamMember } from "@/api/interfaces/team";
import { getRolesApi, getTeamApi, resendTeamInviteApi } from "@/api/team";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRequest } from "@/components/hooks/use-request";
import EditMemberModal from "@/components/settings/edit-member-modal";
import InviteTeamModal from "@/components/settings/invite-team-modal";
import RoleMatrix from "@/components/settings/role-matrix";
import SettingsActions from "@/components/settings/settings-actions";
import TeamTable from "@/components/settings/team-table";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";

const INVITE_MODAL = "invite";
const EDIT_MODAL = "edit";

function loadErrorMessage(error: ApiError, fallbackMessage: string): string {
  return isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : fallbackMessage;
}

/**
 * The people who can sign in to the console, and the fixed role matrix.
 * Estate managers only: the route guard and the platform both refuse the
 * other roles.
 */
const SettingsTeam = () => {
  const modal = useOverlay("modal");
  const [searchParameters] = useSearchParams();
  const teamRequest = useFetcher(getTeamApi, {});
  const rolesRequest = useFetcher(getRolesApi, {});
  const resendInviteRequest = useRequest(resendTeamInviteApi);
  const [resendingMemberId, setResendingMemberId] = useState<string | null>(
    null,
  );
  /** Kept after the URL parameter is gone, while the modal closes. */
  const [lastEditedMember, setLastEditedMember] = useState<TeamMember | null>(
    null,
  );

  const teamMembers = teamRequest.response;
  const editedMemberId =
    modal.value === EDIT_MODAL ? searchParameters.get("memberId") : null;
  const editedMember =
    teamMembers?.find(
      (teamMember) => teamMember.id === editedMemberId && !teamMember.you,
    ) ?? null;

  function refreshTeam() {
    void teamRequest.makeRequest();
  }

  function openEditor(teamMember: TeamMember) {
    setLastEditedMember(teamMember);
    modal.open(EDIT_MODAL, { memberId: teamMember.id });
  }

  async function resendInvite(teamMember: TeamMember) {
    setResendingMemberId(teamMember.id);
    const [, error] = await resendInviteRequest.makeRequest(teamMember.id);
    setResendingMemberId(null);
    if (error) {
      NotifyError(error.message);
      return;
    }
    NotifySuccess(`Invite sent again to ${teamMember.email}`);
  }

  return (
    <>
      <SettingsActions>
        <Button
          variant="primary"
          dimension="md"
          onClick={() => modal.open(INVITE_MODAL)}
          leftSlot={() => <PlusIcon className="h-4 w-4" aria-hidden="true" />}
        >
          Invite a person
        </Button>
      </SettingsActions>

      <Card isPadded={false}>
        <div className="px-5 pt-5">
          <CardHeader
            title="Console team"
            subtitle="People who can sign in here. Guards use the gate phone, not the console."
          />
        </div>
        {teamMembers ? (
          teamMembers.length > 0 ? (
            <TeamTable
              teamMembers={teamMembers}
              resendingMemberId={resendingMemberId}
              onEditMember={openEditor}
              onResendInvite={resendInvite}
            />
          ) : (
            <EmptyState
              title="Nobody on the team yet"
              description="Invite the people who help you run the estate."
            />
          )
        ) : teamRequest.error ? (
          <ErrorState
            message={loadErrorMessage(
              teamRequest.error,
              "We couldn’t load the team.",
            )}
            onRetry={refreshTeam}
          />
        ) : (
          <div className="px-5 pb-5">
            <SkeletonRows rows={4} label="Loading the team" />
          </div>
        )}
      </Card>

      <Card isPadded={false}>
        <div className="px-5 pt-5">
          <CardHeader title="What each role can do" />
        </div>
        {rolesRequest.response ? (
          <RoleMatrix roleDefinitions={rolesRequest.response} />
        ) : rolesRequest.error ? (
          <ErrorState
            message={loadErrorMessage(
              rolesRequest.error,
              "We couldn’t load the roles.",
            )}
            onRetry={() => void rolesRequest.makeRequest()}
          />
        ) : (
          <div className="px-5 pb-5">
            <SkeletonRows rows={4} label="Loading the roles" />
          </div>
        )}
      </Card>

      <InviteTeamModal
        isOpen={modal.value === INVITE_MODAL}
        onClose={modal.close}
        onInvited={() => {
          refreshTeam();
          modal.close();
        }}
      />

      <EditMemberModal
        isOpen={editedMember !== null}
        teamMember={editedMember ?? lastEditedMember}
        onClose={modal.close}
        onChanged={() => {
          refreshTeam();
          modal.close();
        }}
        onStale={refreshTeam}
      />
    </>
  );
};

export default SettingsTeam;
