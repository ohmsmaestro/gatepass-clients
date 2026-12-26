/** 192 · Levies & payments (WebLevies.dc.html): settlements to the estate account (modal not designed). */
import { useMemo, useState } from "react";
import { getSettlementsApi } from "@/api/levies";
import { useFetcher } from "@/components/hooks/use-fetcher";
import Button from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatAmount, formatDateTime } from "@/utils/functions/format";
import {
  formatDayKeyShort,
  recentMonthOptions,
  settlementStatusBadge,
} from "@/utils/functions/levies";

const SETTLEMENT_COLUMN_HEADINGS = ["Date", "Amount", "Status", "Reference"];

interface SettlementsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/**
 * `/levies?modal=settlements`: what Gatepass has paid, and will pay, into
 * the estate account in a month: Date · Amount · Status · Reference.
 * These are the estate's own settlements; a landlord's are never listed.
 */
const SettlementsModal = ({ isOpen, onClose }: SettlementsModalProps) => {
  const monthOptions = useMemo(() => recentMonthOptions(), []);
  const [month, setMonth] = useState(monthOptions[0]?.value ?? "");
  const settlementsRequest = useFetcher(
    getSettlementsApi,
    // The month is asked for only while the modal is open.
    { month: isOpen ? month : "" },
    ["month"],
  );
  const { error } = settlementsRequest;
  // A platform that does not serve settlements yet reads as a month with none.
  const isNotServed = error?.status === 404;
  const settlements =
    isNotServed || (!error && !settlementsRequest.isLoading)
      ? (settlementsRequest.response?.items ?? [])
      : undefined;
  const shownSettlements = isNotServed ? [] : settlements;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Settlements"
      description="Service charge and levies settle to the estate account the next business day."
      dimensions="2xl"
      footer={
        <Button variant="outline" dimension="md" onClick={onClose}>
          Close
        </Button>
      }
    >
      <Select
        id="settlements-month"
        label="Month"
        dimension="md"
        className="max-w-[220px]"
        value={month}
        onChange={(changeEvent) => setMonth(changeEvent.target.value)}
      >
        {monthOptions.map((monthOption) => (
          <option key={monthOption.value} value={monthOption.value}>
            {monthOption.label}
          </option>
        ))}
      </Select>
      <div className="mt-4 overflow-hidden rounded-md border border-line">
        {error && !isNotServed ? (
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the settlements."
            }
            onRetry={() => void settlementsRequest.makeRequest()}
            traceId={error.traceId}
          />
        ) : shownSettlements === undefined ? (
          <TableSkeleton
            columns={SETTLEMENT_COLUMN_HEADINGS}
            rows={4}
            label="Loading the settlements"
          />
        ) : shownSettlements.length === 0 ? (
          <EmptyState
            title="No settlements this month"
            description="A settlement appears here the day after residents pay."
          />
        ) : (
          <Table>
            <caption className="sr-only">
              Settlements to the estate account
            </caption>
            <TableHead>
              <tr>
                <TableHeadItem first>Date</TableHeadItem>
                <TableHeadItem>Amount</TableHeadItem>
                <TableHeadItem>Status</TableHeadItem>
                <TableHeadItem className="pr-5">Reference</TableHeadItem>
              </tr>
            </TableHead>
            <TableBody>
              {shownSettlements.map((settlement) => {
                const status = settlementStatusBadge(settlement.status);
                return (
                  <TableRow key={settlement.id}>
                    <TableCell first className="font-figure tabular-nums">
                      {formatDayKeyShort(settlement.scheduledFor)}
                    </TableCell>
                    <TableCell className="font-figure tabular-nums text-content">
                      {formatAmount(settlement.amountKobo)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge
                        status={settlement.status}
                        tone={status.tone}
                        label={status.label}
                        hasDot={status.hasDot}
                      />
                      {settlement.holdUntil ? (
                        <span className="mt-1 block whitespace-normal text-sm text-content-secondary">
                          Held until {formatDateTime(settlement.holdUntil)}{" "}
                          after the account change
                        </span>
                      ) : null}
                      {settlement.failureReason ? (
                        <span className="mt-1 block whitespace-normal text-sm text-danger-fg">
                          {settlement.failureReason}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell className="pr-5 font-figure tabular-nums">
                      {settlement.reference}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </div>
    </Modal>
  );
};

export default SettlementsModal;
