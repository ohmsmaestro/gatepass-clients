/**
 * Copy for 128 · Ledger (Ledger.dc.html), 129 · Payment received (LandlordReceipt.dc.html) and 130 · Record an off-app payment (RecordPayment.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const ledgerCopy = {
  s128: {
    title: "Ledger",
    sharedWithTenants: "Shared with your tenants",
    /**
     * The ledger and its three totals cover the last twelve months (the
     * platform's answer without a cycle), not the month the dashboard
     * counts, so it says so.
     */
    sharedWithTenantsPeriod: "Shared with your tenants · last 12 months",
    /** Heading for a caretaker who does not see the ledger (TICKETS LND-206). */
    recordedByYouHeading: "Recorded by you",
    exportLabel: "Export",
    cycleSummary: "Summary of the last 12 months",
    collectedSoFar: "Collected so far",
    percent: (percent: number) => `${percent}%`,
    percentCollected: (percent: number) => `${percent}% collected`,
    outstanding: "Outstanding",
    awaitingTenant: "Awaiting tenant",
    filterLabel: "Filter entries",
    filters: {
      ALL: "All",
      RENT: "Rent",
      SERVICE_CHARGE: "Service charge",
      DEPOSITS: "Deposits",
      CASH: "Cash",
    },
    /** The filter's word inside "No {rent} entries in the last 12 months." */
    filterWords: {
      RENT: "rent",
      SERVICE_CHARGE: "service charge",
      DEPOSITS: "deposit",
      CASH: "cash",
    },
    recordCash: "Record cash",
    loading: "Loading the ledger",
    // Proposed.
    loadingMore: "Loading older entries",
    /** Together: "Nothing recorded yet. Payments appear here as they land." */
    emptyTitle: "Nothing recorded yet.",
    emptyBody: "Payments appear here as they land.",
    filteredEmpty: (filterWord: string) =>
      `No ${filterWord} entries in the last 12 months.`,

    /** Row titles: "Rent · Flat 2", "Cash · Flat 1", "Deposit refund · Flat 5". */
    entryTitle: (kindLabel: string, unit: string) => `${kindLabel} · ${unit}`,
    kinds: {
      RENT: "Rent",
      SERVICE_CHARGE: "Service charge",
      DEPOSIT: "Deposit",
      // Proposed: kinds the artboard does not show.
      AGENCY_FEE: "Agency fee",
      LEGAL_FEE: "Legal fee",
      LEVY: "Levy",
    },
    depositRefund: "Deposit refund",
    // Proposed: money paid out that is not a deposit.
    refund: "Refund",
    /** Off-app methods as a row title: "Cash · Flat 1". */
    offAppKinds: {
      CASH: "Cash",
      TRANSFER: "Transfer",
      CHEQUE: "Cheque",
    },
    /** Method words inside a row's line: "Ifeoma Nwosu · transfer · 15 Dec". */
    methodWords: {
      BANK_TRANSFER: "transfer",
      USSD: "USSD",
      // Proposed: methods the artboard does not show.
      WALLET: "wallet",
      CASH: "cash",
      TRANSFER: "transfer",
      CHEQUE: "cheque",
    },
    recordedByYou: "recorded by you",
    recordedBy: (name: string) => `recorded by ${name}`,
    toFormerTenant: "To former tenant",
    // Proposed: a refund whose tenant the platform names.
    toTenant: (tenantName: string) => `To ${tenantName}`,
    // Your own payment of an estate bill (the platform's `paidToEstate`).
    paidToEstate: "Paid to estate",
    // Proposed: a payment that was later refunded or reversed.
    refundedOn: (dayAndMonth: string) => `refunded ${dayAndMonth}`,
    // Proposed: what a screen reader says for the month's net.
    monthNet: (amount: string) => `Net ${amount}`,
    statuses: {
      SETTLED: "Settled",
      AWAITING_TENANT: "Awaiting tenant",
      PAID_OUT: "Paid out",
      OWING: "Owing",
    },
    // Proposed: a bill whose day has not come yet (not owed until then).
    dueOn: (dayAndMonth: string) => `Due ${dayAndMonth}`,
    cashConfirmed: "Cash · confirmed",
    disputed: "Disputed",

    /** Entry sheet for a row without a receipt (not designed, TICKETS LND-186). */
    // Proposed: the sheet's title.
    entryTitleSheet: "Entry",
    entryType: "Type",
    entryUnit: "Unit",
    entryTenant: "Tenant",
    entryDate: "Date",
    entryAmount: "Amount",
    entryStatus: "Status",
    entryRecordedBy: "Recorded by",
    // Proposed: the day a payment was refunded or reversed.
    entryRefunded: "Refunded",
    // Proposed: the signed-in person recorded the entry.
    entryRecordedByYou: "You",
    viewDispute: "View dispute",
  },

  s129: {
    title: "Payment received",
    report: "Report",
    /** Pre-filled message for support (gap G-17). */
    reportMessage: (reference: string) => `Payment ${reference}`,
    // Proposed: a receipt that covers several charges.
    coversMore: (label: string, extraCount: number) =>
      `${label} + ${extraCount} more`,
    // Proposed: a receipt with no charge label.
    payment: "Payment",
    settled: "✓ Settled",
    settlesOn: (dayAndMonth: string) => `Settles ${dayAndMonth}`,
    // Proposed: waiting to settle with no date from the platform.
    settlesSoon: "Settling",
    onHold: "On hold",
    reversed: "Reversed",
    // Proposed: the payout of this payment failed and is retried.
    payoutFailed: "Payout failed",
    from: (payerName: string) => `From ${payerName}`,
    // Proposed: the landlord's own payment of an estate bill.
    paidToEstateTitle: "Paid to estate",
    to: (payeeName: string) => `To ${payeeName}`,
    reference: "Reference",
    paid: "Paid",
    method: "Method",
    methods: {
      BANK_TRANSFER: "Bank transfer",
      USSD: "USSD",
      // Proposed: methods the artboard does not show.
      WALLET: "Wallet",
      CASH: "Cash",
      TRANSFER: "Transfer",
      CHEQUE: "Cheque",
    },
    covers: "Covers",
    // Proposed: the platform gives the end of the period only.
    coversUntil: (date: string) => `Until ${date}`,
    /** "1 Mar 2027 – 28 Feb 2028" */
    coversPeriod: (fromDate: string, toDate: string) =>
      `${fromDate} – ${toDate}`,
    gatepassFee: "Gatepass fee",
    settledTo: "Settled to",
    settledOn: "Settled on",
    timeline: "Timeline",
    /** "16 Dec, 10:02 am" */
    timelineTime: (dayAndMonth: string, time: string) =>
      `${dayAndMonth}, ${time}`,
    share: "Share",
    pdf: "PDF",
    loading: "Loading the receipt",
    // Proposed: the text put in the share sheet.
    shareTitle: "Gatepass receipt",
    shareMessage: (
      label: string,
      amount: string,
      payerName: string,
      paidAt: string,
      reference: string,
      link: string,
    ) =>
      `Gatepass receipt\n${label}\n${amount} from ${payerName}\nPaid ${paidAt}\nReference ${reference}\n${link}`,
    // Proposed copy: said after a long press on the reference copies it.
    referenceCopied: "Reference copied",
    // Proposed copy: screen-reader hint on the reference row.
    referenceCopyHint: "Long press to copy",
    // Proposed.
    pdfFailed: "Couldn’t open the receipt. Try again.",
  },

  s130: {
    title: "Record payment",
    intro:
      "Got paid in cash or by direct transfer? Record it so the shared ledger stays complete. Your tenant confirms it.",
    /** "Ngozi Eze · Flat 1" */
    tenantAndUnit: (tenantName: string, unitLabel: string) =>
      `${tenantName} · ${unitLabel}`,
    owes: (amount: string) => `Owes ${amount}`,
    change: "Change",
    // Proposed: no tenant chosen yet.
    chooseTenant: "Choose a tenant",
    chooseTenantDetail: "Who paid you?",
    amountReceived: "Amount received",
    // Proposed.
    amountRequired: "Enter the amount you received",
    exceedsBalance: (firstName: string, balance: string) =>
      `That’s more than ${firstName} owes (${balance}).`,
    methodQuestion: "How were you paid?",
    methods: {
      CASH: "Cash",
      TRANSFER: "Transfer",
      CHEQUE: "Cheque",
    },
    dateReceived: "Date received",
    // Proposed.
    dateRequired: "Choose the date",
    dateInFuture: "The date can’t be in the future",
    chargeLabel: "For",
    // Proposed.
    chargePlaceholder: "Choose",
    proofLabel: "Proof (optional)",
    proofPrompt: "Drop a receipt or bank alert screenshot",
    // Proposed: the note after type and size of the attached proof.
    proofNote: "shown to your tenant",
    // Proposed: send pressed while the proof failed to upload.
    proofFailed: "Retry the proof or remove it.",
    send: (firstName: string) => `Send to ${firstName} to confirm`,
    // Proposed: the button before a tenant is chosen.
    sendNoTenant: "Send to confirm",
    nothingOwing: (firstName: string) => `Nothing is owing for ${firstName}.`,
    // Proposed.
    tenantFallback: "your tenant",
    loading: "Loading tenants",

    /** Tenant picker sheet (not designed, TICKETS LND-188). */
    tenantSheetTitle: "Who paid you?",
    // Proposed.
    noTenantsOwing: "No tenant owes anything right now.",
    /** Charge picker sheet (not designed, TICKETS LND-188). */
    chargeSheetTitle: "For",
    chargeBalance: (amount: string) => `${amount} owing`,

    /** Waiting state. */
    waitingFor: (firstName: string) => `Waiting for ${firstName}`,
    justNow: "Just now",
    /** "Cash · 14 Dec · Flat 1" */
    waitingLine: (method: string, dayAndMonth: string, unitLabel: string) =>
      `${method} · ${dayAndMonth} · ${unitLabel}`,
    whenConfirmedBefore: (firstName: string) =>
      `When ${firstName} confirms, the ledger shows `,
    whenConfirmedStatus: "Paid · confirmed by both",
    whenConfirmedAfter: (balance: string) =>
      ` and their balance drops to ${balance}.`,
    // Proposed: opened later from the ledger, the balance is not known.
    whenConfirmedAfterNoBalance: " and their balance drops.",
    ifDisputed:
      "If they dispute it, the entry is flagged for both of you and nothing changes until you agree.",
    done: "Done",
    statuses: {
      CONFIRMED: "Cash · confirmed",
      DISPUTED: "Flagged",
      CORRECTED: "Corrected",
      // Proposed.
      WITHDRAWN: "Withdrawn",
    },
    withdraw: "Withdraw entry",
    // Proposed: the confirmation before withdrawing.
    withdrawTitle: "Withdraw this entry?",
    withdrawBody: (firstName: string) =>
      `It’s removed from the ledger and ${firstName} is no longer asked to confirm it.`,
    withdrawKeep: "Keep entry",
    // Proposed.
    withdrawn: "Entry withdrawn",
    // Proposed: the tenant answered before the withdrawal arrived.
    alreadyAnswered: "Your tenant has already answered this entry.",
    loadingEntry: "Loading the entry",
  },
};
