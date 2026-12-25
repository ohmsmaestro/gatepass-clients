/** 164 · Gate activity (WebGateActivity.dc.html): the log table. */
import type { GateActivityRow } from "@/api/interfaces/gate";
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
import { formatTime } from "@/utils/functions/format";
import {
  formatStay,
  gateAvatarTone,
  gateStatusBadge,
  visitorDescription,
} from "@/utils/functions/gate";

/** The headings, also drawn by the table's skeleton. */
export const GATE_LOG_COLUMN_HEADINGS = [
  "Time",
  "Visitor",
  "House",
  "Gate",
  "Plate",
  "Guard",
  "Stayed",
  "Status",
];

interface GateLogTableProps {
  gateActivityRows: GateActivityRow[];
  /** The visit whose drawer is open; its row stays highlighted. */
  selectedVisitId: string | null;
  onOpenVisit: (visitId: string) => void;
}

interface VisitorCellProps {
  gateActivityRow: GateActivityRow;
  onOpenVisit: (visitId: string) => void;
}

/**
 * Avatar, name and "pass type · detail". The name is the row's button, so
 * the drawer opens from the keyboard too; a refusal has no visit to open
 * and is plain text.
 */
const VisitorCell = ({ gateActivityRow, onOpenVisit }: VisitorCellProps) => {
  const { visitId } = gateActivityRow;
  return (
    <span className="flex items-center gap-2.5">
      <Avatar
        name={gateActivityRow.visitor}
        dimension="md"
        tone={gateAvatarTone(gateActivityRow)}
      />
      <span className="min-w-0">
        {visitId ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpenVisit(visitId);
            }}
            className="block rounded-xs text-left font-semibold text-content hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          >
            {gateActivityRow.visitor}
          </button>
        ) : (
          <span className="block font-semibold text-content">
            {gateActivityRow.visitor}
          </span>
        )}
        <span className="block text-sm font-normal text-content-secondary">
          {visitorDescription(gateActivityRow)}
        </span>
      </span>
    </span>
  );
};

/**
 * Time · Visitor · House · Gate · Plate · Guard · Stayed · Status, newest
 * first. Read-only: the log is written by the gate phones. A row with a
 * visit opens its drawer; a missing value is a dash.
 */
const GateLogTable = ({
  gateActivityRows,
  selectedVisitId,
  onOpenVisit,
}: GateLogTableProps) => (
  <Table>
    <caption className="sr-only">Entries and exits at the gates</caption>
    <TableHead>
      <tr>
        <TableHeadItem first>Time</TableHeadItem>
        <TableHeadItem>Visitor</TableHeadItem>
        <TableHeadItem>House</TableHeadItem>
        <TableHeadItem>Gate</TableHeadItem>
        <TableHeadItem>Plate</TableHeadItem>
        <TableHeadItem>Guard</TableHeadItem>
        <TableHeadItem>Stayed</TableHeadItem>
        <TableHeadItem className="pr-5">Status</TableHeadItem>
      </tr>
    </TableHead>
    <TableBody>
      {gateActivityRows.map((gateActivityRow) => {
        const { visitId } = gateActivityRow;
        const status = gateStatusBadge(gateActivityRow);
        return (
          <TableRow
            key={
              visitId ??
              gateActivityRow.eventId ??
              `${gateActivityRow.time}-${gateActivityRow.visitor}`
            }
            isSelected={Boolean(visitId) && visitId === selectedVisitId}
            onClick={visitId ? () => onOpenVisit(visitId) : undefined}
          >
            <TableCell
              first
              className="font-figure font-normal tabular-nums text-content-secondary"
            >
              {formatTime(gateActivityRow.time)}
            </TableCell>
            <TableCell>
              <VisitorCell
                gateActivityRow={gateActivityRow}
                onOpenVisit={onOpenVisit}
              />
            </TableCell>
            <TableCell>{gateActivityRow.unitLabel}</TableCell>
            <TableCell>{gateActivityRow.gate}</TableCell>
            <TableCell className="font-figure tabular-nums">
              {gateActivityRow.plate ?? "—"}
            </TableCell>
            <TableCell>{gateActivityRow.guard}</TableCell>
            <TableCell className="font-figure tabular-nums">
              {gateActivityRow.stayedMinutes === null
                ? "—"
                : formatStay(gateActivityRow.stayedMinutes)}
            </TableCell>
            <TableCell className="pr-5">
              <StatusBadge
                status={gateActivityRow.statusKind}
                tone={status.tone}
                label={status.label}
              />
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);

export default GateLogTable;
