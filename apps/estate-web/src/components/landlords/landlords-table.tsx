/** 185 · Landlords (WebLandlords.dc.html): the landlords table. */
import { useNavigate } from "react-router-dom";
import type { LandlordRow } from "@/api/interfaces/landlords";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordLink } from "@/components/ui/text-link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { TableItemMenu } from "@/components/ui/table-item-menu";
import { formatPhone } from "@/utils/functions/format";
import {
  identityBadge,
  landlordStatusBadge,
  unitLabelList,
} from "@/utils/functions/people";

/** The headings, also drawn by the table's skeleton. */
export const LANDLORD_COLUMN_HEADINGS = [
  "Landlord",
  "Units",
  "Tenants",
  "Identity",
  "Caretaker",
  "Status",
];

interface LandlordsTableProps {
  landlordRows: LandlordRow[];
  /** The invite being sent again, to disable its menu meanwhile. */
  resendingInviteId: string | null;
  onResendInvite: (landlordRow: LandlordRow) => void;
  onCopyInviteLink: (landlordRow: LandlordRow) => void;
  onCancelInvite: (landlordRow: LandlordRow) => void;
}

/**
 * Landlord · Units · Tenants · Identity · Caretaker · Status. The name is
 * the link; the whole row opens the landlord too. A landlord who has not
 * joined carries the invite actions (not designed: the artboard draws no
 * row actions).
 */
const LandlordsTable = ({
  landlordRows,
  resendingInviteId,
  onResendInvite,
  onCopyInviteLink,
  onCancelInvite,
}: LandlordsTableProps) => {
  const navigate = useNavigate();

  return (
    <Table>
      <caption className="sr-only">Landlords of this estate</caption>
      <TableHead>
        <tr>
          <TableHeadItem first>Landlord</TableHeadItem>
          <TableHeadItem>Units</TableHeadItem>
          <TableHeadItem>Tenants</TableHeadItem>
          <TableHeadItem title="Gatepass checks identity when the landlord joins.">
            Identity
          </TableHeadItem>
          <TableHeadItem>Caretaker</TableHeadItem>
          <TableHeadItem>Status</TableHeadItem>
          <TableHeadItem last>
            <span className="sr-only">Actions</span>
          </TableHeadItem>
        </tr>
      </TableHead>
      <TableBody>
        {landlordRows.map((landlordRow) => {
          const landlordPath = `/landlords/${landlordRow.id}`;
          const hasJoined = landlordRow.status !== "INVITED";
          const identity = identityBadge(landlordRow.identity);
          const status = landlordStatusBadge(
            landlordRow.status,
            landlordRow.invitedDaysAgo ?? null,
            landlordRow.invite?.status,
          );
          const { invite } = landlordRow;
          return (
            <TableRow
              key={landlordRow.id}
              onClick={() => navigate(landlordPath)}
            >
              <TableCell first>
                <RecordLink
                  to={landlordPath}
                  onClick={(event) => event.stopPropagation()}
                >
                  {landlordRow.name}
                </RecordLink>
                <p className="font-figure text-sm font-normal tabular-nums text-content-secondary">
                  {formatPhone(landlordRow.phone)}
                </p>
              </TableCell>
              <TableCell>
                {/* A long list is cut short so the row's menu stays on screen. */}
                <span
                  className="block max-w-[28rem] truncate"
                  title={unitLabelList(landlordRow.units)}
                >
                  {unitLabelList(landlordRow.units) || "—"}
                </span>
              </TableCell>
              <TableCell className="font-figure tabular-nums">
                {hasJoined ? landlordRow.tenants : "—"}
              </TableCell>
              <TableCell>
                {identity ? (
                  <StatusBadge
                    status={landlordRow.identity.status}
                    tone={identity.tone}
                    // The method (BVN / NIN) is for the landlord's own page.
                    label={identity.label.split(" · ")[0]}
                  />
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell>{landlordRow.caretaker ?? "—"}</TableCell>
              <TableCell>
                <StatusBadge
                  status={landlordRow.status}
                  tone={status.tone}
                  label={status.label}
                  hasDot={status.hasDot}
                />
              </TableCell>
              <TableCell last onClick={(event) => event.stopPropagation()}>
                {invite ? (
                  <TableItemMenu
                    label={`Actions for ${landlordRow.name}`}
                    actions={[
                      {
                        label: "Resend invite",
                        onSelect: () => onResendInvite(landlordRow),
                        disabled: resendingInviteId === invite.id,
                      },
                      ...(invite.status === "WAITING"
                        ? [
                            {
                              label: "Copy link",
                              onSelect: () => onCopyInviteLink(landlordRow),
                            },
                          ]
                        : []),
                      {
                        label: "Cancel invite",
                        onSelect: () => onCancelInvite(landlordRow),
                        tone: "danger" as const,
                      },
                    ]}
                  />
                ) : null}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};

export default LandlordsTable;
