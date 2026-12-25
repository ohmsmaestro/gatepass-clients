/** 172 · Guards & gates (WebGuards.dc.html): the guards table. */
import { useNavigate } from "react-router-dom";
import type { GuardRow } from "@/api/interfaces/guards";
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
import { lastActiveLabel } from "@/utils/functions/activity";
import { formatDayAndMonth } from "@/utils/functions/format";
import {
  guardRoleLabel,
  guardStatusBadge,
  usualGateLabel,
} from "@/utils/functions/guards";

/** The headings, also drawn by the table's skeleton. */
export const GUARD_COLUMN_HEADINGS = [
  "Guard",
  "Role",
  "Usual gate",
  "Shift today",
  "Status",
  "Entries today",
  "Last active",
];

interface GuardsTableProps {
  guardRows: GuardRow[];
}

/**
 * Under the name: the masked phone, or "Added 22 Dec" for a guard who has
 * not created a PIN yet (when the platform says when they were added).
 */
function guardDescription(guardRow: GuardRow): string {
  if (guardRow.status === "SETUP_PENDING" && guardRow.addedOn) {
    return `Added ${formatDayAndMonth(`${guardRow.addedOn}T12:00:00+01:00`)}`;
  }
  return guardRow.phoneMasked;
}

/**
 * Guard · Role · Usual gate · Shift today · Status · Entries today · Last
 * active. The name is the link and the whole row opens the guard's page.
 * There is no row menu: a guard is edited, reset and removed on their page.
 */
const GuardsTable = ({ guardRows }: GuardsTableProps) => {
  const navigate = useNavigate();

  return (
    <Table>
      <caption className="sr-only">Guards of this estate</caption>
      <TableHead>
        <tr>
          <TableHeadItem first>Guard</TableHeadItem>
          <TableHeadItem>Role</TableHeadItem>
          <TableHeadItem>Usual gate</TableHeadItem>
          <TableHeadItem>Shift today</TableHeadItem>
          <TableHeadItem>Status</TableHeadItem>
          <TableHeadItem>Entries today</TableHeadItem>
          <TableHeadItem className="pr-5">Last active</TableHeadItem>
        </tr>
      </TableHead>
      <TableBody>
        {guardRows.map((guardRow) => {
          const guardPath = `/guards/${guardRow.id}`;
          const isOnShift = guardRow.onShift === true;
          const status = guardStatusBadge(guardRow.status, isOnShift);
          return (
            <TableRow key={guardRow.id} onClick={() => navigate(guardPath)}>
              <TableCell first>
                <span className="flex items-center gap-2.5">
                  <Avatar
                    name={guardRow.name}
                    dimension="md"
                    tone={guardRow.status === "ACTIVE" ? undefined : "warning"}
                  />
                  <span className="min-w-0">
                    <RecordLink
                      to={guardPath}
                      onClick={(event) => event.stopPropagation()}
                    >
                      {guardRow.name}
                    </RecordLink>
                    <span className="block font-figure text-sm font-normal tabular-nums text-content-secondary">
                      {guardDescription(guardRow)}
                    </span>
                  </span>
                </span>
              </TableCell>
              <TableCell>{guardRoleLabel(guardRow.role)}</TableCell>
              <TableCell>{usualGateLabel(guardRow.usualGate)}</TableCell>
              <TableCell>{guardRow.shiftToday ?? "—"}</TableCell>
              <TableCell>
                <StatusBadge
                  status={guardRow.status}
                  tone={status.tone}
                  label={status.label}
                  hasDot={status.hasDot}
                />
              </TableCell>
              <TableCell className="font-figure tabular-nums">
                {isOnShift || guardRow.entriesToday > 0
                  ? guardRow.entriesToday
                  : "—"}
              </TableCell>
              <TableCell className="pr-5 font-figure tabular-nums">
                {lastActiveLabel(guardRow.lastActiveAt)}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};

export default GuardsTable;
