import { formatNaira } from "@gatepass/core";
import type { RadioCardOption } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { Dispute, RentOptions } from "../api/disputesApi";

/** What a report is about: a payment made in the app, or one the landlord recorded. */
export type DisputeSubjectType = "PAYMENT" | "OFF_APP_PAYMENT";

/** The reasons the form offers. */
export type DisputeReason =
  | "WRONG_AMOUNT"
  | "NOT_RECEIVED"
  | "CHARGED_TWICE"
  | "NOT_PAID"
  | "OTHER";

/** Longest "Tell us more" the form accepts. */
export const MAXIMUM_STATEMENT_LENGTH = 500;

const PAYMENT_REASONS: readonly DisputeReason[] = [
  "WRONG_AMOUNT",
  "NOT_RECEIVED",
  "CHARGED_TWICE",
  "OTHER",
];

const OFF_APP_PAYMENT_REASONS: readonly DisputeReason[] = [
  "NOT_PAID",
  "WRONG_AMOUNT",
  "OTHER",
];

/**
 * The "What's wrong?" cards, first one selected by default. A payment the
 * landlord recorded gets the reasons that fit a refused record.
 */
export function reasonOptionsFor(
  subjectType: DisputeSubjectType,
): readonly RadioCardOption<DisputeReason>[] {
  const reasons =
    subjectType === "OFF_APP_PAYMENT"
      ? OFF_APP_PAYMENT_REASONS
      : PAYMENT_REASONS;
  return reasons.map((reason) => ({
    value: reason,
    label: copy.disputes.dispute.reasons[reason],
  }));
}

/** "Tell us more" must be filled for "Something else". */
export function isStatementMissing(
  reason: DisputeReason,
  statement: string,
): boolean {
  return reason === "OTHER" && statement.trim().length === 0;
}

/** A case that no longer waits on anyone. */
export function isDisputeOver(dispute: Pick<Dispute, "status">): boolean {
  return dispute.status === "RESOLVED" || dispute.status === "CLOSED";
}

/** The "Status" row of a case. */
export function disputeStatusWords(
  dispute: Pick<Dispute, "status" | "resolution">,
): string {
  const sentCopy = copy.disputes.disputeSent;
  if (dispute.status === "WAITING_FOR_LANDLORD") {
    return sentCopy.waitingForLandlord;
  }
  if (!isDisputeOver(dispute)) {
    return sentCopy.withSupport;
  }
  switch (dispute.resolution) {
    case "RECORD_CORRECTED":
      return sentCopy.resolvedCorrected;
    case "RECORD_STANDS":
      return sentCopy.resolvedStands;
    case "WITHDRAWN":
      return sentCopy.withdrawn;
    default:
      return sentCopy.resolved;
  }
}

/** The "Payment" row of a case: what the report did to the record. */
export function disputePaymentWords(
  dispute: Pick<Dispute, "status" | "resolution">,
): string {
  const sentCopy = copy.disputes.disputeSent;
  if (!isDisputeOver(dispute)) {
    return sentCopy.flaggedUnchanged;
  }
  return dispute.resolution === "RECORD_CORRECTED"
    ? sentCopy.paymentCorrected
    : sentCopy.paymentUnchanged;
}

/** Heading and body of the case screen for where the case stands. */
export function disputeHeadingAndBody(
  dispute: Pick<Dispute, "status" | "resolution" | "correctedAmountKobo">,
  landlordName: string | undefined,
): { heading: string; body: string } {
  const sentCopy = copy.disputes.disputeSent;
  if (dispute.status === "WAITING_FOR_LANDLORD") {
    return {
      heading: sentCopy.heading,
      body: sentCopy.body(landlordName ?? sentCopy.landlordFallback),
    };
  }
  if (!isDisputeOver(dispute)) {
    return {
      heading: sentCopy.headingWithSupport,
      body: sentCopy.bodyWithSupport,
    };
  }
  if (dispute.resolution === "WITHDRAWN") {
    return {
      heading: sentCopy.headingWithdrawn,
      body: sentCopy.bodyWithdrawn,
    };
  }
  if (dispute.resolution === "RECORD_CORRECTED") {
    return {
      heading: sentCopy.headingResolved,
      body:
        typeof dispute.correctedAmountKobo === "number"
          ? sentCopy.bodyCorrectedTo(formatNaira(dispute.correctedAmountKobo))
          : sentCopy.bodyCorrected,
    };
  }
  return { heading: sentCopy.headingResolved, body: sentCopy.bodyStands };
}

/**
 * The rent still to come after a confirmed payment (45): the year the next
 * charge covers and the day it is due. The instalment is preferred over
 * the full amount, since a part payment is what a landlord records.
 */
export function nextRentDue(
  rentOptions: RentOptions | undefined,
): { year: string; dueOn: string } | undefined {
  const nextOption =
    rentOptions?.options.find((option) => option.plan === "INSTALMENT") ??
    rentOptions?.options[0];
  if (nextOption === undefined) {
    return undefined;
  }
  return {
    year: nextOption.coversFrom.slice(0, 4),
    dueOn: nextOption.nextDue,
  };
}
