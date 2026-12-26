import { formatDate } from "@gatepass/core";
import { copy } from "../../../shared/copy/en";
import type {
  ClosureBlocker,
  ClosureReason,
  DataExport,
} from "../hooks/useYourData";

/** The word the person types before the account can be closed. */
export const CLOSURE_CONFIRM_WORD = "DELETE";

/** Whether the typed word is the confirmation, whatever its case or spacing. */
export function isClosureConfirmed(typedText: string): boolean {
  return typedText.trim().toUpperCase() === CLOSURE_CONFIRM_WORD;
}

/** What the "Copy of your data" card says and offers. */
export interface DataExportView {
  /** The grey line under the card's words. */
  statusLine: string | null;
  /** The links of a ready copy; `null` while there is nothing to open. */
  links: { pdfUrl: string | undefined; csvUrl: string | undefined } | null;
  /** "Request a copy" is offered: nothing is being prepared. */
  canRequest: boolean;
}

/**
 * The state of the latest request (`GET /landlord/privacy/export`): being
 * prepared, ready with its links until they expire, expired or failed.
 * `null` is "never asked".
 */
export function dataExportView(dataExport: DataExport | null): DataExportView {
  if (dataExport === null) {
    return { statusLine: null, links: null, canRequest: true };
  }
  switch (dataExport.status) {
    case "REQUESTED":
    case "PREPARING":
      return {
        statusLine: copy.yourData.exportPreparing,
        links: null,
        canRequest: false,
      };
    case "READY": {
      const hasLink =
        dataExport.pdfUrl !== undefined || dataExport.csvUrl !== undefined;
      return {
        statusLine: dataExport.expiresAt
          ? copy.yourData.exportReadyUntil(formatDate(dataExport.expiresAt))
          : copy.yourData.exportReady,
        links: hasLink
          ? { pdfUrl: dataExport.pdfUrl, csvUrl: dataExport.csvUrl }
          : null,
        // The platform allows one request per 24 hours after a ready one
        // and answers `EXPORT_ALREADY_REQUESTED` before that.
        canRequest: true,
      };
    }
    case "EXPIRED":
      return {
        statusLine: copy.yourData.exportExpired,
        links: null,
        canRequest: true,
      };
    case "FAILED":
      return {
        statusLine: copy.yourData.exportFailed,
        links: null,
        canRequest: true,
      };
  }
}

/**
 * The reasons the landlord app offers for closing the account, in the
 * order of the contract (`LandlordAccountDeletionRequest.reason`). The
 * choice is optional: none chosen, the platform records `OTHER`.
 */
export const CLOSURE_REASON_OPTIONS: readonly {
  value: ClosureReason;
  label: string;
}[] = [
  { value: "SOLD_PROPERTY", label: copy.yourData.reasons.SOLD_PROPERTY },
  {
    value: "TENANTS_NOT_ON_IT",
    label: copy.yourData.reasons.TENANTS_NOT_ON_IT,
  },
  {
    value: "USING_ANOTHER_SERVICE",
    label: copy.yourData.reasons.USING_ANOTHER_SERVICE,
  },
  {
    value: "TOO_MANY_NOTIFICATIONS",
    label: copy.yourData.reasons.TOO_MANY_NOTIFICATIONS,
  },
  { value: "PRIVACY", label: copy.yourData.reasons.PRIVACY },
  { value: "OTHER", label: copy.yourData.reasons.OTHER },
];

const BLOCKER_MESSAGES: Record<string, string> = {
  ACTIVE_TENANCIES: copy.yourData.blockedByTenancies,
  UNPAID_SETTLEMENT: copy.yourData.blockedByPayout,
  OPEN_DISPUTE: copy.yourData.blockedByDispute,
};

/**
 * The words for what stops a closure. A landlord is stopped by tenancies
 * that are invited, active or ending (`ACTIVE_TENANCIES`), by a payout
 * still on its way (`UNPAID_SETTLEMENT`) and by a payment report that is
 * not settled (`OPEN_DISPUTE`); any other blocker is shown in the
 * platform's own words.
 */
export function closureBlockerMessages(
  blockers: readonly ClosureBlocker[],
): string[] {
  return blockers.map(
    (blocker) => BLOCKER_MESSAGES[blocker.code] ?? blocker.message,
  );
}
