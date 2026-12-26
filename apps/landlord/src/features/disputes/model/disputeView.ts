import type { Schema } from "@gatepass/api-client";
import { firstNameOf, formatDayAndMonth, formatNaira } from "@gatepass/core";
import type { StatusTone } from "@gatepass/tokens";
import { copy } from "../../../shared/copy/en";

export type DisputeDetail = Schema<"LandlordDisputeDetail">;
export type DisputeEvidence = Schema<"LandlordDisputeEvidence">;
/** What `POST /landlord/disputes/{id}/respond` answers. */
export type AnsweredDispute = Schema<"LandlordDispute">;

/** The days both sides have to agree before support steps in. */
export const DISPUTE_RESPONSE_DAYS = 5;

/** Whether the landlord can still answer (SYSTEM_DESIGN section 7). */
export function isAwaitingLandlord(dispute: DisputeDetail): boolean {
  return dispute.status === "WAITING_FOR_LANDLORD";
}

/** The pill in the header: "4 days left", "Due today", or the status once answered. */
export function disputeHeaderPill(dispute: DisputeDetail): {
  label: string;
  tone: StatusTone;
} {
  if (dispute.status === "WAITING_FOR_LANDLORD") {
    return {
      label:
        dispute.daysLeft <= 0
          ? copy.s131.dueToday
          : copy.s131.daysLeft(dispute.daysLeft),
      tone: "check",
    };
  }
  return {
    label: copy.s131.status[dispute.status],
    tone: dispute.status === "RESOLVED" ? "allow" : "neutral",
  };
}

/** One column of the comparison card. */
export interface DisputeSide {
  /** The amount in kobo; `null` when that side states none. */
  amountKobo: number | null;
  /** Shown large instead of an amount, e.g. "Not received". */
  headline: string | null;
  /** "Cash · 4 Jan"; `null` when there is nothing to add. */
  detail: string | null;
}

/** "YOUR RECORD": the amount with how and when it was received. */
export function yourRecordSide(dispute: DisputeDetail): DisputeSide {
  const { method, date } = dispute.yourRecord;
  const methodLabel = method ? copy.s131.method[method] : null;
  const dateLabel = date ? formatDayAndMonth(date) : null;
  return {
    amountKobo: dispute.yourRecord.amountKobo,
    headline: null,
    detail:
      methodLabel !== null && dateLabel !== null
        ? copy.s131.methodAndDate(methodLabel, dateLabel)
        : (methodLabel ?? dateLabel),
  };
}

/**
 * "TENANT SAYS": the amount they state with what they contest; without an
 * amount the reason itself is the headline.
 */
export function tenantSaysSide(dispute: DisputeDetail): DisputeSide {
  const reasonLabel = copy.s131.reason[dispute.tenantSays.reason];
  const amountKobo = dispute.tenantSays.amountKobo;
  return amountKobo === undefined
    ? { amountKobo: null, headline: reasonLabel, detail: null }
    : { amountKobo, headline: null, detail: reasonLabel };
}

/** A piece of evidence with the caption under its thumbnail. */
export interface CaptionedEvidence {
  key: string;
  evidence: DisputeEvidence;
  caption: string;
}

function evidenceCaption(evidence: DisputeEvidence): string {
  const note = evidence.note?.trim();
  if (evidence.by === "TENANT") {
    return note
      ? copy.s131.tenantEvidenceWithNote(note)
      : copy.s131.tenantEvidence;
  }
  if (evidence.by === "SUPPORT") {
    return note
      ? copy.s131.supportEvidenceWithNote(note)
      : copy.s131.supportEvidence;
  }
  return note
    ? copy.s131.yourEvidenceSentWithNote(note)
    : copy.s131.yourEvidenceSent;
}

/** The evidence of one side or more, in the order sent, with captions. */
export function captionedEvidence(
  dispute: DisputeDetail,
  sides: readonly DisputeEvidence["by"][],
): CaptionedEvidence[] {
  return dispute.evidence
    .filter((evidence) => sides.includes(evidence.by))
    .map((evidence, evidencePosition) => ({
      key: evidence.fileId ?? `${evidence.by}-${evidencePosition}`,
      evidence,
      caption: evidenceCaption(evidence),
    }));
}

/** The read-only state of 131 once the dispute no longer waits for the landlord. */
export interface DisputeOutcome {
  banner: { message: string; tone: StatusTone };
  /** Response and final amount, as the platform holds them. */
  rows: { label: string; value: string; isNumeric?: boolean }[];
  /** The note as sent; `null` when there is none. */
  responseNote: string | null;
}

/**
 * What 131 shows instead of the form (TICKETS LND-190). The detail carries
 * the landlord's answer and the outcome (`response`, `correctedAmountKobo`,
 * `responseNote`, `resolution`; absent or null until there are any), so the
 * state reads the same on any phone. `answeredDispute`, the answer of
 * `respond` when this phone sent it, only fills in until the detail is
 * read again.
 */
export function disputeOutcome(
  dispute: DisputeDetail,
  answeredDispute: AnsweredDispute | null,
): DisputeOutcome {
  const resolution = dispute.resolution ?? answeredDispute?.resolution ?? null;
  const response = dispute.response ?? answeredDispute?.response ?? null;
  const correctedAmountKobo =
    dispute.correctedAmountKobo ?? answeredDispute?.correctedAmountKobo ?? null;
  const responseNote =
    dispute.responseNote ?? answeredDispute?.responseNote ?? null;

  const banner: DisputeOutcome["banner"] =
    dispute.status === "ESCALATED" || dispute.status === "IN_REVIEW"
      ? { message: copy.s131.supportReviewing, tone: "check" }
      : resolution !== null
        ? {
            message: copy.s131.resolvedWithOutcome(
              copy.s131.resolution[resolution],
            ),
            tone: "allow",
          }
        : dispute.status === "CLOSED"
          ? { message: copy.s131.closed, tone: "neutral" }
          : { message: copy.s131.resolved, tone: "allow" };

  const rows: DisputeOutcome["rows"] = [];
  if (response !== null) {
    rows.push({
      label: copy.s131.yourResponseSent,
      value: copy.s131.response[response],
    });
  }
  if (resolution === "RECORD_CORRECTED" && correctedAmountKobo !== null) {
    rows.push({
      label: copy.s131.finalAmount,
      value: formatNaira(correctedAmountKobo),
      isNumeric: true,
    });
  }
  return { banner, rows, responseNote };
}

/** "Note to Adaeze", or "Note to your tenant" for a case without a name. */
export function disputeNoteLabel(dispute: DisputeDetail): string {
  const firstName = firstNameOf(dispute.tenantName ?? "");
  return firstName ? copy.s131.noteTo(firstName) : copy.s131.noteToTenant;
}
