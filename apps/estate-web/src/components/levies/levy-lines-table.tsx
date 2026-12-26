/** 193 · Q1 2027 — levy detail (WebLevyDetail.dc.html): the per-unit lines. */
import { todayDayKey } from "@gatepass/core";
import type { LevyLine } from "@/api/interfaces/levies";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import { statusBadge } from "@/utils/functions/status";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { formatAmount } from "@/utils/functions/format";
import { formatDayKeyShort, payChannelLabel } from "@/utils/functions/levies";

/** The headings, also drawn by the table's skeleton. */
export const LEVY_LINE_COLUMN_HEADINGS = [
  "Unit",
  "Billed to",
  "Amount",
  "Status",
  "Reminders",
  "Paid",
];

interface LevyLinesTableProps {
  levyLines: LevyLine[];
}

/** "Transfer · today", "USSD · 15 Dec". */
function paidText(paid: NonNullable<LevyLine["paid"]>): string {
  const paidDay =
    paid.on === todayDayKey() ? "today" : formatDayKeyShort(paid.on);
  return `${payChannelLabel(paid.channel)} · ${paidDay}`;
}

/**
 * Unit · Billed to · Amount · Status · Reminders · Paid. One line per
 * billed unit; the payer and its role line ("Tenant", "Vacant · landlord
 * pays") are the platform's. There are no row actions and no row link:
 * reminders are automatic and nothing can be marked paid or waived here.
 */
const LevyLinesTable = ({ levyLines }: LevyLinesTableProps) => (
  <Table>
    <caption className="sr-only">Units billed for this levy</caption>
    <TableHead>
      <tr>
        <TableHeadItem first>Unit</TableHeadItem>
        <TableHeadItem>Billed to</TableHeadItem>
        <TableHeadItem>Amount</TableHeadItem>
        <TableHeadItem>Status</TableHeadItem>
        <TableHeadItem>Reminders</TableHeadItem>
        <TableHeadItem className="pr-5">Paid</TableHeadItem>
      </tr>
    </TableHead>
    <TableBody>
      {levyLines.map((levyLine) => {
        const isPaid = levyLine.status === "PAID";
        return (
          <TableRow key={levyLine.id}>
            <TableCell first>{levyLine.unitLabel}</TableCell>
            <TableCell>
              <span className="flex items-center gap-2.5">
                <Avatar
                  name={levyLine.billedTo.name}
                  dimension="md"
                  tone={
                    levyLine.billedTo.role === "TENANT" ? undefined : "info"
                  }
                />
                <span className="min-w-0">
                  <span className="block font-medium text-content">
                    {levyLine.billedTo.name}
                  </span>
                  <span className="block text-sm text-content-secondary">
                    {levyLine.billedTo.roleLabel}
                  </span>
                </span>
              </span>
            </TableCell>
            <TableCell className="font-figure tabular-nums">
              {formatAmount(levyLine.amountKobo)}
            </TableCell>
            <TableCell>
              <StatusBadge
                status={levyLine.status}
                {...statusBadge("levyLine", isPaid ? "PAID" : "OWES")}
              />
            </TableCell>
            <TableCell>
              {levyLine.reminder && !isPaid
                ? `Reminder ${levyLine.reminder.no} · ${formatDayKeyShort(levyLine.reminder.on)}`
                : "—"}
            </TableCell>
            <TableCell className="pr-5">
              {levyLine.paid ? paidText(levyLine.paid) : "—"}
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);

export default LevyLinesTable;
