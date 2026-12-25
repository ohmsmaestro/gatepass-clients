/** 173 · Musa Abubakar — guard detail (WebGuardDetail.dc.html): "Today at Gate 1". */
import type { GateActivityRow } from "@/api/interfaces/gate";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { formatTime } from "@/utils/functions/format";
import { visitCategoryLabel } from "@/utils/functions/gate";
import type { BadgeContent } from "@/utils/functions/people";

export const GUARD_LOG_COLUMN_HEADINGS = ["Time", "What", "House", "Type"];

interface GuardLogTableProps {
  /** The guard's entries, oldest first. */
  gateActivityRows: GateActivityRow[];
}

/** What the guard did, in words: "Checked in Kemi Bello". */
function actionOf(gateActivityRow: GateActivityRow): string {
  if (gateActivityRow.statusKind === "TURNED_AWAY") {
    return `${gateActivityRow.visitor} turned away`;
  }
  if (gateActivityRow.statusKind === "INCIDENT") {
    return gateActivityRow.incidentReference
      ? `Refused entry · ${gateActivityRow.incidentReference}`
      : "Refused entry";
  }
  if (gateActivityRow.category === "WALK_IN") {
    return `Walk-in ${gateActivityRow.visitor} approved`;
  }
  return `Checked in ${gateActivityRow.visitor}`;
}

/** The "Type" badge: Guest (green), Walk-in or Incident (amber), Declined (red). */
function typeBadge(gateActivityRow: GateActivityRow): BadgeContent {
  if (gateActivityRow.statusKind === "TURNED_AWAY") {
    return { label: "Declined", tone: "danger" };
  }
  if (gateActivityRow.statusKind === "INCIDENT") {
    return { label: "Incident", tone: "warning" };
  }
  switch (gateActivityRow.category) {
    case "WALK_IN":
      return { label: "Walk-in", tone: "warning" };
    case "DELIVERY":
      return { label: "Delivery", tone: "info" };
    case "STAFF":
    case "EVENT_GUEST":
      return {
        label: visitCategoryLabel(gateActivityRow.category),
        tone: "purple",
      };
    default:
      return { label: "Guest", tone: "success" };
  }
}

/** Time · What · House · Type: what one guard logged, oldest first. */
const GuardLogTable = ({ gateActivityRows }: GuardLogTableProps) => (
  <Table>
    <caption className="sr-only">Entries this guard logged</caption>
    <TableHead>
      <tr>
        <TableHeadItem first>Time</TableHeadItem>
        <TableHeadItem>What</TableHeadItem>
        <TableHeadItem>House</TableHeadItem>
        <TableHeadItem className="pr-5">Type</TableHeadItem>
      </tr>
    </TableHead>
    <TableBody>
      {gateActivityRows.map((gateActivityRow) => {
        const badge = typeBadge(gateActivityRow);
        return (
          <TableRow
            key={
              gateActivityRow.visitId ??
              gateActivityRow.eventId ??
              `${gateActivityRow.time}-${gateActivityRow.visitor}`
            }
          >
            <TableCell
              first
              className="font-figure font-normal tabular-nums text-content-secondary"
            >
              {formatTime(gateActivityRow.time)}
            </TableCell>
            <TableCell className="font-medium text-content">
              {actionOf(gateActivityRow)}
            </TableCell>
            <TableCell>{gateActivityRow.unitLabel}</TableCell>
            <TableCell className="pr-5">
              <StatusBadge
                status={gateActivityRow.statusKind}
                tone={badge.tone}
                label={badge.label}
              />
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);

export default GuardLogTable;
