/** 192 · Levies & payments (WebLevies.dc.html): the "Bills" table. */
import { useNavigate } from "react-router-dom";
import type { LevyRow } from "@/api/interfaces/levies";
import { ProgressBar } from "@/components/ui/progress-bar";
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
import { formatAmount, formatAmountCompact } from "@/utils/functions/format";
import {
  formatDayKeyShort,
  isLevyOverdue,
  levyStatusBadge,
  percentPaid,
} from "@/utils/functions/levies";

/** The headings, also drawn by the table's skeleton. */
export const BILL_COLUMN_HEADINGS = [
  "Bill",
  "Per unit",
  "Collected",
  "Due",
  "Status",
];

interface BillsTableProps {
  levyRows: LevyRow[];
}

/**
 * Bill · Per unit · Collected · Due · Status. Every bill's name opens its
 * page (the artboard links one). A bill still collecting says how much
 * has come in ("67 of 86 · ₦5.03m"); a bill past its due date with units
 * still owing says "Overdue" beside the date.
 */
const BillsTable = ({ levyRows }: BillsTableProps) => {
  const navigate = useNavigate();

  return (
    <Table>
      <caption className="sr-only">Bills raised by the estate</caption>
      <TableHead>
        <tr>
          <TableHeadItem first>Bill</TableHeadItem>
          <TableHeadItem>Per unit</TableHeadItem>
          <TableHeadItem>Collected</TableHeadItem>
          <TableHeadItem>Due</TableHeadItem>
          <TableHeadItem className="pr-5">Status</TableHeadItem>
        </tr>
      </TableHead>
      <TableBody>
        {levyRows.map((levyRow) => {
          const levyPath = `/levies/${encodeURIComponent(levyRow.id)}`;
          const status = levyStatusBadge(levyRow.status);
          const paidPercent = percentPaid(
            levyRow.unitsPaid,
            levyRow.unitsBilled,
          );
          const isCollecting = levyRow.status === "COLLECTING";
          return (
            <TableRow key={levyRow.id} onClick={() => navigate(levyPath)}>
              <TableCell first>
                <RecordLink
                  to={levyPath}
                  onClick={(event) => event.stopPropagation()}
                >
                  {levyRow.name}
                </RecordLink>
                <span className="block text-sm font-normal text-content-secondary">
                  {levyRow.scopeLabel}
                </span>
              </TableCell>
              <TableCell className="font-figure tabular-nums">
                {formatAmount(levyRow.perUnitKobo)}
              </TableCell>
              <TableCell className="min-w-[150px]">
                <ProgressBar
                  percent={paidPercent}
                  label={`${levyRow.name}: ${levyRow.unitsPaid} of ${levyRow.unitsBilled} units paid`}
                />
                <span className="mt-1.5 block font-figure text-sm tabular-nums text-content-secondary">
                  {levyRow.unitsPaid} of {levyRow.unitsBilled}
                  {isCollecting && levyRow.collectedKobo > 0
                    ? ` · ${formatAmountCompact(levyRow.collectedKobo)}`
                    : ""}
                </span>
              </TableCell>
              <TableCell>
                <span className="font-figure tabular-nums">
                  {formatDayKeyShort(levyRow.dueOn)}
                </span>
                {isLevyOverdue(levyRow) ? (
                  <span className="ml-1.5 text-sm font-semibold text-danger-fg">
                    Overdue
                  </span>
                ) : null}
              </TableCell>
              <TableCell className="pr-5">
                <StatusBadge
                  status={levyRow.status}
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

export default BillsTable;
