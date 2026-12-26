/** 192 · Levies & payments (WebLevies.dc.html): "Latest payments". */
import { BellIcon } from "@heroicons/react/24/outline";
import { todayDayKey } from "@gatepass/core";
import type { ReactNode } from "react";
import type { PaymentRow } from "@/api/interfaces/levies";
import { Avatar } from "@/components/ui/avatar";
import { Callout } from "@/components/ui/callout";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import {
  formatAmount,
  formatDayAndMonth,
  formatTime,
  lagosDayKey,
} from "@/utils/functions/format";
import { payChannelWords } from "@/utils/functions/levies";

interface LatestPaymentsCardProps {
  /** `undefined` while the summary loads. */
  payments: PaymentRow[] | undefined;
  /** The "Statement" control, right of the title. */
  action: ReactNode;
}

/** "1:30 pm" for a payment made today, else "16 Dec". */
function paidWhenText(paidAt: string): string {
  return lagosDayKey(paidAt) === todayDayKey()
    ? formatTime(paidAt)
    : formatDayAndMonth(paidAt);
}

/** A reversed or refunded payment stays in the list and counts in no total. */
function isTakenBack(payment: PaymentRow): boolean {
  return payment.status === "REVERSED" || payment.status === "REFUNDED";
}

/**
 * The newest service-charge and levy payments: unit and payer, the bill,
 * how it was paid and when, and the amount. Read-only: there is nothing
 * to mark, chase or reverse here. The note under the list says reminders
 * are automatic.
 */
const LatestPaymentsCard = ({ payments, action }: LatestPaymentsCardProps) => (
  <Card isPadded={false} className="flex flex-col">
    <div className="px-5 pt-5">
      <CardHeader title="Latest payments" action={action} />
    </div>
    {payments === undefined ? (
      <div className="px-5 pb-4">
        <SkeletonRows rows={4} label="Loading the latest payments" />
      </div>
    ) : payments.length === 0 ? (
      <EmptyState
        title="No payments yet"
        description="Payments appear here as residents pay their bills."
      />
    ) : (
      <ul className="pb-1">
        {payments.map((payment) => (
          <li
            key={payment.paymentId}
            className="flex items-center gap-3 px-5 py-2.5"
          >
            <Avatar name={payment.payer.name} dimension="md" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-base font-semibold text-content">
                {payment.unitLabel} · {payment.payer.name}
              </span>
              <span className="block truncate text-sm text-content-secondary">
                {payment.levyName} · {payChannelWords(payment.channel)} ·{" "}
                {paidWhenText(payment.paidAt)}
              </span>
            </span>
            <span className="shrink-0 text-right">
              <span
                className={
                  isTakenBack(payment)
                    ? "block font-figure text-base font-semibold tabular-nums text-content-muted line-through"
                    : "block font-figure text-base font-semibold tabular-nums text-content"
                }
              >
                {formatAmount(payment.amountKobo)}
              </span>
              {isTakenBack(payment) ? (
                <span className="block text-sm text-content-secondary">
                  {payment.status === "REFUNDED" ? "Refunded" : "Reversed"}
                </span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>
    )}
    <div className="mt-auto px-5 pb-5 pt-2">
      <Callout variant="success" icon={BellIcon}>
        Reminders go out on their own: 7 days before, on the due date, then
        weekly. Residents pay by transfer or USSD.
      </Callout>
    </div>
  </Card>
);

export default LatestPaymentsCard;
