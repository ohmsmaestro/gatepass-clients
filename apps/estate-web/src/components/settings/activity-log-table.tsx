/** 206 · Settings — Activity log (WebAuditLog.dc.html): the log table. */
import type { AuditLogRow } from "@/api/interfaces/audit";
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
import { AUDIT_AREA_LABELS, auditTimeLabel } from "@/utils/functions/audit";

/** The headings, also drawn by the table's skeleton. */
export const ACTIVITY_LOG_COLUMN_HEADINGS = [
  "When",
  "Who",
  "What",
  "Area",
  "Where",
];

interface ActivityLogTableProps {
  auditRows: AuditLogRow[];
}

/** When · Who · What · Area · Where. Rows are a record: none is a link. */
const ActivityLogTable = ({ auditRows }: ActivityLogTableProps) => (
  <Table>
    <caption className="sr-only">
      What the console team did, newest first
    </caption>
    <TableHead>
      <tr>
        <TableHeadItem first>When</TableHeadItem>
        <TableHeadItem>Who</TableHeadItem>
        <TableHeadItem>What</TableHeadItem>
        <TableHeadItem>Area</TableHeadItem>
        <TableHeadItem>Where</TableHeadItem>
      </tr>
    </TableHead>
    <TableBody>
      {auditRows.map((auditRow, rowNumber) => (
        <TableRow key={auditRow.id ?? `${auditRow.at}-${rowNumber}`}>
          <TableCell first className="font-normal text-content-secondary">
            {auditTimeLabel(auditRow.at)}
          </TableCell>
          <TableCell>
            <div className="flex items-center gap-2.5">
              <Avatar name={auditRow.actor.name} dimension="sm" />
              <div className="min-w-0">
                <p className="font-semibold text-content">
                  {auditRow.actor.name}
                </p>
                {auditRow.actor.role ? (
                  <p className="text-sm text-content-secondary">
                    {auditRow.actor.role}
                  </p>
                ) : null}
              </div>
            </div>
          </TableCell>
          <TableCell className="whitespace-normal text-content">
            {auditRow.summary}
          </TableCell>
          <TableCell>
            <StatusBadge
              status={auditRow.area}
              tone="neutral"
              label={AUDIT_AREA_LABELS[auditRow.area] ?? auditRow.area}
            />
          </TableCell>
          <TableCell>{auditRow.clientLabel || "—"}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export default ActivityLogTable;
