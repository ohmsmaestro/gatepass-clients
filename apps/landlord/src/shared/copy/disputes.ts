/**
 * Copy for 131 · Payment dispute (LandlordDispute.dc.html) and 132 · Dispute resolved (DisputeResolved.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const disputesCopy = {
  /** 131 · Payment dispute (LandlordDispute.dc.html) */
  s131: {
    title: "Payment dispute",
    daysLeft: (dayCount: number) =>
      dayCount === 1 ? "1 day left" : `${dayCount} days left`,
    dueToday: "Due today",
    /** `Dispute.status` once it no longer waits for the landlord (SYSTEM_DESIGN section 5.1). */
    status: {
      RESOLVED: "Resolved",
      ESCALATED: "With support",
      IN_REVIEW: "With support",
      CLOSED: "Closed",
    },

    reportedAProblem: (tenantName: string) =>
      `${tenantName} reported a problem`,
    // Proposed: a case that came without the tenant's name.
    tenantReportedAProblem: "Your tenant reported a problem",
    /** "House 12 · GP-RNT-2H7M4C": the record's label and the case reference. */
    reporterDetail: (recordLabel: string, reference: string) =>
      `${recordLabel} · ${reference}`,

    comparison: "Your record and what the tenant says",
    yourRecord: "YOUR RECORD",
    tenantSays: "TENANT SAYS",
    /** "Cash · 4 Jan". */
    methodAndDate: (method: string, dayAndMonth: string) =>
      `${method} · ${dayAndMonth}`,
    /** How the money was received (SYSTEM_DESIGN section 5.1; in-app methods proposed). */
    method: {
      CASH: "Cash",
      TRANSFER: "Transfer",
      CHEQUE: "Cheque",
      BANK_TRANSFER: "Bank transfer",
      USSD: "USSD",
      WALLET: "Wallet",
    },
    // Proposed: what the tenant contests, where the artboard draws their method and date.
    reason: {
      WRONG_AMOUNT: "Wrong amount",
      NOT_RECEIVED: "Not received",
      CHARGED_TWICE: "Charged twice",
      NOT_PAID: "Not paid",
      DEDUCTIONS_NOT_AGREED: "Deductions not agreed",
      OTHER: "Something else",
    },
    statement: (statement: string) => `“${statement}”`,
    tenantEvidence: "Tenant's evidence",
    tenantEvidenceWithNote: (note: string) => `Tenant's evidence: ${note}`,
    // Proposed: evidence added by support or by the landlord.
    supportEvidence: "Evidence from Gatepass support",
    supportEvidenceWithNote: (note: string) =>
      `Evidence from Gatepass support: ${note}`,
    yourEvidenceSent: "Your evidence",
    yourEvidenceSentWithNote: (note: string) => `Your evidence: ${note}`,
    // Proposed: the full-screen viewer.
    openEvidence: (caption: string) => `Open ${caption}`,
    closeViewer: "Close",
    evidenceNotShown: "This file can’t be shown here.",
    openFile: "Open file",
    evidenceUnavailable: "This file is no longer available.",

    yourResponse: "Your response",
    response: {
      CORRECT_RECORD: "Correct my record",
      DISAGREE: "I disagree",
    },
    correctedAmount: "Corrected amount",
    // Proposed: a payment made in the app is returned whole, never in part.
    refundedWhole: (amount: string, firstName: string | null) =>
      `Correcting this returns the whole ${amount} to ${firstName ?? "your tenant"}’s Gatepass wallet. The bill is owed again and the money leaves your next payout.`,
    noteTo: (firstName: string) => `Note to ${firstName}`,
    // Proposed: a case that came without the tenant's name.
    noteToTenant: "Note to your tenant",
    yourEvidence: "Your evidence (optional)",
    addEvidence: "Add a receipt or bank alert",
    addEvidenceDetail: "Optional · helps support if you can’t agree",
    note: (dayCount: number) =>
      `If you don’t agree within ${dayCount} days, Gatepass support reviews both sides. Reminders for this payment are paused.`,
    sendResponse: "Send response",

    // Proposed: validation the artboard does not draw.
    correctedAmountRequired: "Enter the corrected amount.",
    noteRequired: "Write a note to your tenant.",
    failedFile: "Retry or remove the file that failed to upload.",
    fieldRefused: "Check this and try again.",

    /** Read-only states (TICKETS LND-190). */
    supportReviewing: "Gatepass support is reviewing this case.",
    resolved: "Resolved",
    resolvedWithOutcome: (outcome: string) => `Resolved · ${outcome}`,
    // Proposed: `Dispute.resolution` in words.
    resolution: {
      RECORD_CORRECTED: "record corrected",
      RECORD_STANDS: "your record stands",
      WITHDRAWN: "withdrawn by the tenant",
    },
    // Proposed.
    closed: "This case is closed.",
    finalAmount: "Final amount",
    yourResponseSent: "Your response",
    yourNote: "Your note",
    // Proposed: read by screen readers while the screen loads.
    loading: "Loading the dispute",
  },

  /** 132 · Dispute resolved (DisputeResolved.dc.html) */
  s132: {
    correctedHeading: "Record corrected",
    correctedBody: (amount: string, firstName: string) =>
      `The payment now shows ${amount} for both of you, and ${firstName}’s balance has been updated.`,
    // Proposed: a case that came without the tenant's name.
    correctedBodyTenant: (amount: string) =>
      `The payment now shows ${amount} for both of you, and your tenant’s balance has been updated.`,
    // Proposed: the correction of a payment made in the app.
    refundedHeading: "Payment returned",
    refundedBody: (amount: string, firstName: string | null) =>
      `${amount} went back to ${firstName ?? "your tenant"}’s Gatepass wallet. The bill is owed again and the payment no longer counts towards your payout.`,
    refunded: "Returned",
    /** Not designed: the "I disagree" outcome (TICKETS LND-190). */
    disagreedHeading: "Sent to Gatepass support",
    disagreedBody:
      "Support reviews both sides and updates you within 2 working days. Reminders for this payment stay paused.",
    caseLabel: "Case",
    newAmount: "New amount",
    yourRecord: "Your record",
    status: "Status",
    statusResolved: "Resolved",
    statusWithSupport: "With support",
    backToLedger: "Back to ledger",
  },
};
