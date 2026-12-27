import type { Schema } from "@gatepass/api-client";
import {
  formatDate,
  formatDateTime,
  formatDayAndMonth,
  formatNaira,
  formatTime,
} from "@gatepass/core";
import type { StatusTone } from "@gatepass/tokens";
import type { PaymentReceiptRow, TimelineEvent } from "@gatepass/mobile-ui";
import { copy } from "../../../shared/copy/en";

export type Receipt = Schema<"LandlordReceipt">;

/** How a receipt is written on 129. */
export interface ReceiptPresentation {
  /** "Rent · 2027 · Flat 2". */
  label: string;
  pill: { label: string; tone: StatusTone | "lime" };
  amountKobo: number;
  /** "From Ifeoma Nwosu". */
  payerLine: string;
  rows: PaymentReceiptRow[];
  /** Newest first. */
  timeline: TimelineEvent[];
  /** The dispute to open from "Report", when one is open. */
  openDisputeId: string | null;
}

const OPEN_DISPUTE_STATUSES: ReadonlySet<Schema<"LandlordDisputeStatus">> =
  new Set(["WAITING_FOR_LANDLORD", "ESCALATED", "IN_REVIEW"]);

function settlementPill(receipt: Receipt): ReceiptPresentation["pill"] {
  const settlement = receipt.settlement;
  // A voided receipt (the payment was reversed or refunded) stays readable
  // and says so, whatever its payout did.
  if (receipt.status === "VOIDED") {
    return { label: copy.s129.reversed, tone: "deny" };
  }
  switch (settlement.status) {
    case "PAID_OUT":
      return { label: copy.s129.settled, tone: "lime" };
    case "ON_HOLD":
      return { label: copy.s129.onHold, tone: "check" };
    case "REVERSED":
      return { label: copy.s129.reversed, tone: "deny" };
    case "FAILED":
      return { label: copy.s129.payoutFailed, tone: "deny" };
    case "PENDING":
    case "PROCESSING":
      return {
        label:
          settlement.on === null
            ? copy.s129.settlesSoon
            : copy.s129.settlesOn(formatDayAndMonth(settlement.on)),
        tone: "check",
      };
  }
}

/**
 * "Covers" — "1 Mar 2027 – 28 Feb 2028" from `coversFrom` and `coversTo`;
 * "Until {date}" from `paidUntil` when the platform sent no period (a
 * receipt issued before the period was recorded); no row when the receipt
 * covers no rent.
 */
function coversRows(receipt: Receipt): PaymentReceiptRow[] {
  if (receipt.coversFrom && receipt.coversTo) {
    return [
      {
        label: copy.s129.covers,
        value: copy.s129.coversPeriod(
          formatDate(receipt.coversFrom),
          formatDate(receipt.coversTo),
        ),
      },
    ];
  }
  if (receipt.paidUntil === null) {
    return [];
  }
  return [
    {
      label: copy.s129.covers,
      value: copy.s129.coversUntil(formatDate(receipt.paidUntil)),
    },
  ];
}

function receiptLabel(receipt: Receipt): string {
  const firstCover = receipt.covers[0];
  if (firstCover === undefined) {
    return copy.s129.payment;
  }
  return receipt.covers.length > 1
    ? copy.s129.coversMore(firstCover.label, receipt.covers.length - 1)
    : firstCover.label;
}

/**
 * The receipt card, its rows and timeline (TICKETS LND-185). "Settled to"
 * and "Settled on" appear only once the money has been paid out; "Covers"
 * is the period of `coversFrom` – `coversTo`. `now` decides which timeline
 * events have happened. With `isPaidToEstate` the receipt is the
 * landlord's own payment of an estate bill: it names who was paid ("To
 * Palm Estate RA"), reads "Paid", and leaves out the estate's own payout
 * ("Settled to", "Settled on"), which is not the landlord's to see.
 */
export function presentReceipt(
  receipt: Receipt,
  {
    isPaidToEstate = false,
    now = new Date(),
  }: { isPaidToEstate?: boolean; now?: Date } = {},
): ReceiptPresentation {
  const isSettled =
    !isPaidToEstate && receipt.settlement.status === "PAID_OUT";
  const rows: PaymentReceiptRow[] = [
    {
      label: copy.s129.reference,
      value: receipt.reference,
      isNumeric: true,
      isSelectable: true,
    },
    { label: copy.s129.paid, value: formatDateTime(receipt.paidAt) },
    { label: copy.s129.method, value: copy.s129.methods[receipt.method] },
    ...coversRows(receipt),
    {
      label: copy.s129.gatepassFee,
      value: formatNaira(receipt.feeKobo),
      isNumeric: true,
    },
    ...(isSettled
      ? [{ label: copy.s129.settledTo, value: receipt.payee.bankMasked }]
      : []),
    ...(isSettled && receipt.settlement.on !== null
      ? [
          {
            label: copy.s129.settledOn,
            value: formatDate(receipt.settlement.on),
          },
        ]
      : []),
  ];

  const timeline = [...receipt.timeline]
    .sort((firstEvent, secondEvent) =>
      secondEvent.at.localeCompare(firstEvent.at),
    )
    .map((timelineEvent, eventPosition) => ({
      key: `${timelineEvent.at}-${eventPosition}`,
      title: timelineEvent.title,
      timeText: copy.s129.timelineTime(
        formatDayAndMonth(timelineEvent.at),
        formatTime(timelineEvent.at),
      ),
      detail: timelineEvent.detail,
      isDone: new Date(timelineEvent.at).getTime() <= now.getTime(),
    }));

  return {
    label: receiptLabel(receipt),
    pill:
      isPaidToEstate && receipt.status !== "VOIDED"
        ? { label: copy.s129.paid, tone: "lime" }
        : settlementPill(receipt),
    amountKobo: receipt.amountKobo,
    payerLine: isPaidToEstate
      ? copy.s129.to(receipt.payee.name)
      : copy.s129.from(receipt.payer.name),
    rows,
    timeline,
    openDisputeId:
      receipt.dispute && OPEN_DISPUTE_STATUSES.has(receipt.dispute.status)
        ? receipt.dispute.id
        : null,
  };
}

/** The text put in the share sheet, ending with the public receipt link. */
export function receiptShareMessage(
  receipt: Receipt,
  publicWebUrl: string,
): string {
  return copy.s129.shareMessage(
    receiptLabel(receipt),
    formatNaira(receipt.amountKobo),
    receipt.payer.name,
    formatDateTime(receipt.paidAt),
    receipt.reference,
    `${publicWebUrl}/r/${encodeURIComponent(receipt.reference)}`,
  );
}
