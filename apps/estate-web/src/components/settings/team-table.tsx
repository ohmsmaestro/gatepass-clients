/** 201 · Settings — Team & roles (WebTeam.dc.html): the "Console team" table. */
import type { TeamMember } from "@/api/interfaces/team";
import { Avatar } from "@/components/ui/avatar";
import { Spinner } from "@/components/ui/loader";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { TextButton } from "@/components/ui/text-link";
import { lastActiveLabel } from "@/utils/functions/activity";
import { roleLabel } from "@/utils/functions/status";

interface TeamTableProps {
  teamMembers: TeamMember[];
  /** The invite being sent again, while its request runs. */
  resendingMemberId: string | null;
  onEditMember: (teamMember: TeamMember) => void;
  onResendInvite: (teamMember: TeamMember) => void;
}

/**
 * Person · Role · Last active · Security · action. A row has one action:
 * "Resend" while the invite is open, "Edit" afterwards, and none on the
 * signed-in user's own row.
 */
const TeamTable = ({
  teamMembers,
  resendingMemberId,
  onEditMember,
  onResendInvite,
}: TeamTableProps) => (
  <Table>
    <caption className="sr-only">People who can sign in to the console</caption>
    <TableHead>
      <tr>
        <TableHeadItem first>Person</TableHeadItem>
        <TableHeadItem>Role</TableHeadItem>
        <TableHeadItem>Last active</TableHeadItem>
        <TableHeadItem>Security</TableHeadItem>
        <TableHeadItem last>
          <span className="sr-only">Actions</span>
        </TableHeadItem>
      </tr>
    </TableHead>
    <TableBody>
      {teamMembers.map((teamMember) => {
        const isInvited = teamMember.security === "INVITED";
        return (
          <TableRow key={teamMember.id}>
            <TableCell first>
              <div className="flex items-center gap-2.5">
                <Avatar name={teamMember.name} dimension="md" />
                <div className="min-w-0">
                  <p className="font-semibold text-content">
                    {teamMember.name}
                  </p>
                  <p className="text-sm font-normal text-content-secondary">
                    {teamMember.email}
                    {teamMember.you ? " · you" : ""}
                  </p>
                </div>
              </div>
            </TableCell>
            <TableCell>{roleLabel(teamMember.role)}</TableCell>
            <TableCell>{lastActiveLabel(teamMember.lastActiveAt)}</TableCell>
            <TableCell>
              {isInvited ? (
                <StatusBadge status="INVITED" tone="info" label="Invited" />
              ) : (
                <StatusBadge
                  status="TWO_STEP_ON"
                  tone="success"
                  label="2-step on"
                />
              )}
            </TableCell>
            <TableCell last>
              {teamMember.you ? null : isInvited ? (
                resendingMemberId === teamMember.id ? (
                  <span className="inline-flex items-center gap-1.5 text-content-secondary">
                    <Spinner className="h-4 w-4 text-primary-500" />
                    Sending…
                  </span>
                ) : (
                  <TextButton
                    aria-label={`Resend the invite to ${teamMember.name}`}
                    disabled={resendingMemberId !== null}
                    onClick={() => onResendInvite(teamMember)}
                  >
                    Resend
                  </TextButton>
                )
              ) : (
                <TextButton
                  aria-label={`Edit ${teamMember.name}`}
                  onClick={() => onEditMember(teamMember)}
                >
                  Edit
                </TextButton>
              )}
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);

export default TeamTable;
