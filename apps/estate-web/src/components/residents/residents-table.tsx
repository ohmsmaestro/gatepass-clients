/** 189 · Residents (WebResidents.dc.html): the residents table. */
import { useNavigate } from "react-router-dom";
import type { ResidentRow } from "@/api/interfaces/residents";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { RecordLink } from "@/components/ui/text-link";
import {
  isStaffRow,
  residentHouseholdText,
  residentRowDescription,
  residentStatusBadge,
  unitLabelAsDrawn,
} from "@/utils/functions/residents";
import type { StatusTone } from "@/utils/functions/status";

/** The headings, also drawn by the table's skeleton. */
export const RESIDENT_COLUMN_HEADINGS = [
  "Resident",
  "Unit",
  "Landlord",
  "Household",
  "Visits this month",
  "Status",
];

interface ResidentsTableProps {
  residentRows: ResidentRow[];
}

/** The avatar follows the row: red when paused, grey once the tenancy ended. */
function avatarTone(residentRow: ResidentRow): StatusTone | undefined {
  if (residentRow.status === "PAUSED") {
    return "danger";
  }
  if (residentRow.status === "ENDED") {
    return "neutral";
  }
  return residentRow.status === "INVITE_WAITING" ? "info" : undefined;
}

/**
 * Resident · Unit · Landlord · Household · Visits this month · Status.
 * Read-only: there is no row menu and no way to add or edit a resident.
 * The name is the link and the whole row opens the household's page; a
 * staff row opens the household it works for.
 */
const ResidentsTable = ({ residentRows }: ResidentsTableProps) => {
  const navigate = useNavigate();

  return (
    <Table>
      <caption className="sr-only">Residents of this estate</caption>
      <TableHead>
        <tr>
          <TableHeadItem first>Resident</TableHeadItem>
          <TableHeadItem>Unit</TableHeadItem>
          <TableHeadItem>Landlord</TableHeadItem>
          <TableHeadItem>Household</TableHeadItem>
          <TableHeadItem>Visits this month</TableHeadItem>
          <TableHeadItem className="pr-5">Status</TableHeadItem>
        </tr>
      </TableHead>
      <TableBody>
        {residentRows.map((residentRow, rowNumber) => {
          const residentPath = `/residents/${residentRow.tenancyId}`;
          const status = residentStatusBadge(residentRow.status);
          const hasVisits =
            !isStaffRow(residentRow) &&
            (residentRow.status === "ACTIVE" ||
              residentRow.status === "PAUSED");
          return (
            <TableRow
              // Staff rows of one household share its tenancy.
              key={`${residentRow.tenancyId}-${residentRow.name}-${rowNumber}`}
              onClick={() => navigate(residentPath)}
            >
              <TableCell first>
                <span className="flex items-center gap-2.5">
                  <Avatar
                    name={residentRow.name}
                    dimension="md"
                    tone={avatarTone(residentRow)}
                  />
                  <span className="min-w-0">
                    <RecordLink
                      to={residentPath}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {residentRow.name}
                    </RecordLink>
                    <span className="block font-figure text-sm font-normal tabular-nums text-content-secondary">
                      {residentRowDescription(residentRow)}
                    </span>
                  </span>
                </span>
              </TableCell>
              <TableCell>{unitLabelAsDrawn(residentRow.unitLabel)}</TableCell>
              <TableCell>{residentRow.landlordName ?? "—"}</TableCell>
              <TableCell>{residentHouseholdText(residentRow)}</TableCell>
              <TableCell className="font-figure tabular-nums">
                {hasVisits ? residentRow.visitsThisMonth : "—"}
              </TableCell>
              <TableCell className="pr-5">
                <StatusBadge
                  status={residentRow.status}
                  tone={status.tone}
                  label={status.label}
                  hasDot={status.hasDot}
                />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};

export default ResidentsTable;
