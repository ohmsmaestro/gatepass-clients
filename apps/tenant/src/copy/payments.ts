import { plural } from "@gatepass/core";

/**
 * 34 · Bills hub, 35 · Pay rent, 36 · Confirm payment, 37 · Bank transfer
 * pending, the USSD waiting screen, 38 · Rent paid receipt, 39 · Payment
 * failed, 40 · Payment history and 41 · Receipt. Design copy is verbatim;
 * strings for states the design does not draw come from
 * docs/01-tenant-app/TICKETS.md (TEN-169 to TEN-180, TEN-186) and are
 * marked "Not designed". Where the design names the sample people
 * ("Mr Okafor", "Adaeze") the names in the data are used.
 */
export const paymentsCopy = {
  /** The ways to pay, shared by 35, the power method sheet, 38, 39, 40 and 41. */
  methods: {
    name: {
      BANK_TRANSFER: "Bank transfer",
      USSD: "USSD",
      WALLET: "Gatepass wallet",
    },
    /** A payment the landlord recorded outside the app. */
    offAppName: {
      BANK_TRANSFER: "Bank transfer",
      USSD: "USSD",
      WALLET: "Gatepass wallet",
      CASH: "Cash",
      TRANSFER: "Transfer",
      CHEQUE: "Cheque",
    },
    shortName: {
      BANK_TRANSFER: "Bank transfer",
      USSD: "USSD",
      WALLET: "Wallet",
      CASH: "recorded by landlord",
      TRANSFER: "recorded by landlord",
      CHEQUE: "recorded by landlord",
    },
    lastUsed: "Last used",
    free: "free",
    fee: (amount: string) => `${amount} fee`,
    // TEN-170 replaces the design's "dedicated account": the account expires.
    accountForThisPayment: "account made for this payment",
    anyBank: "Any bank",
    noDataNeeded: "no data needed",
    walletBalance: (amount: string) => `${amount} balance`,
    notEnough: "not enough",
    listLabel: "Pay with",
    needsInternet: "Payments need internet",
  },

  /** "Payment in progress" on Home and Bills. Not designed (TEN-176). */
  pendingBanner: {
    title: "Payment in progress",
    transfer: (amount: string) => `${amount} by bank transfer · Continue`,
    ussd: (amount: string) => `${amount} by USSD · Continue`,
    power: "Your electricity token is on its way · View",
  },

  /** 34 · Bills hub (Bills.dc.html) */
  bills: {
    title: "Bills",
    heroLabel: "Due soon",
    heroEyebrow: "Due in the next 30 days",
    heroSummary: (billCount: number, nextDate: string) =>
      `${plural(billCount, "bill")} · next one ${nextDate}`,
    payAll: "Pay all bills",
    // Not designed (TEN-169).
    nothingDue: "Nothing due in the next 30 days",
    homeBills: "Home bills",
    billCount: (billCount: number) => plural(billCount, "bill"),
    listLabel: "Home bills",
    rentPayee: (landlordName: string) => `To ${landlordName}`,
    due: (date: string) => `Due ${date}`,
    // Not designed (TEN-169).
    overdue: "Overdue",
    billLabel: (title: string, amount: string, due: string) =>
      `${title}, ${amount}, ${due}`,
    // Not designed: a bill paid in part, and a payment the landlord
    // recorded that the tenant has not confirmed yet (platform D-16).
    paidSoFar: (amount: string) => `${amount} paid so far`,
    awaitingConfirmation: (amount: string) =>
      `${amount} recorded by your landlord, waiting for you to confirm`,
    electricity: "Electricity",
    electricityPrepaid: (maskedMeter: string) => `Prepaid meter ${maskedMeter}`,
    electricityPrepaidLeft: (maskedMeter: string, kilowattHours: string) =>
      `Prepaid meter ${maskedMeter} · ${kilowattHours} kWh left`,
    // Not designed: the home has a postpaid meter, or none saved.
    electricityPostpaid: (maskedMeter: string) =>
      `Postpaid meter ${maskedMeter}`,
    electricityNoMeter: "Add your meter to buy power",
    topUp: "Top up",
    prepaid: "Prepaid",
    postpaid: "Postpaid",
    addMeter: "Add meter",
    comingSoon: "Coming soon",
    comingSoonTiles: [
      { title: "Cable TV and internet", detail: "DStv, GOtv, fibre" },
      { title: "Rent savings", detail: "Save weekly for 2028" },
    ],
    joinWaitlist: "Join the waitlist",
    // Not designed (TEN-169).
    onTheList: "You’re on the list",
    // Not designed: the design names the tenant ("Only Adaeze can pay rent
    // and bills"); a household member's phone does not know that name.
    memberNote: "Only the tenant can pay rent and bills.",
    loadingLabel: "Loading bills",
    errorTitle: "We couldn’t load your bills",
  },

  /** 35 · Pay rent (PayRent.dc.html) */
  checkout: {
    title: "Pay rent",
    // Not designed (TEN-170, G-08): several bills at once.
    billsTitle: "Pay bills",
    summary: (unitLabel: string, year: string) =>
      `${unitLabel} · Rent for ${year}`,
    billsSummary: (unitLabel: string, billCount: number) =>
      `${unitLabel} · ${plural(billCount, "bill")}`,
    coversNote: (fromDate: string, toDate: string) =>
      `Covers ${fromDate} – ${toDate}`,
    instalmentNote: (
      instalmentNumber: number,
      instalmentCount: number,
      nextAmount: string,
      nextDate: string,
    ) =>
      `Instalment ${instalmentNumber} of ${instalmentCount} · next ${nextAmount} on ${nextDate}`,
    // Not designed: the last instalment has nothing after it.
    lastInstalmentNote: (instalmentNumber: number, instalmentCount: number) =>
      `Instalment ${instalmentNumber} of ${instalmentCount}`,
    amountLabel: "Amount",
    plan: { FULL: "Full year", INSTALMENT: "Agreed instalment" },
    rentFullLine: (monthCount: number) =>
      monthCount > 0 ? `Rent · ${plural(monthCount, "month")}` : "Rent",
    rentInstalmentLine: (instalmentNumber: number, instalmentCount: number) =>
      `Rent · instalment ${instalmentNumber} of ${instalmentCount}`,
    addServiceCharge: (label: string) => `Add ${lowerFirst(label)}`,
    serviceChargeOff: "Off",
    processingFee: "Processing fee",
    feeFree: "Free",
    payWith: "Pay with",
    pay: (amount: string) => `Pay ${amount}`,
    settlesTo: (payeeName: string, bankMasked: string) =>
      `Settles to ${[payeeName, bankMasked].filter(Boolean).join(" · ")}`,
    settlesToEach: "Settles to each biller",
    // Not designed (TEN-170).
    underDispute:
      "You reported a problem with this payment. You can still pay.",
    notPayable: "This bill has changed. We’ve refreshed what’s due.",
    walletShort: "Your wallet balance has changed. Choose another way to pay.",
    methodUnavailable: "This way to pay isn’t available right now.",
    noMethod: "No way to pay is available right now. Try again later.",
    // Not designed: nothing is open to pay.
    nothingToPayTitle: "Nothing to pay right now",
    nothingToPayBody: "Bills appear here as soon as they’re due.",
    ownerOnly: "Only the tenant can pay rent and bills.",
    loadingLabel: "Loading payment options",
    errorTitle: "We couldn’t load the payment options",
    // Not designed (TEN-170): the USSD bank picker.
    bankSheetTitle: "Which bank will you pay from?",
    bankSheetBody: "USSD only works from a phone line linked to that bank.",
    bankSearchPlaceholder: "Search banks",
    bankListLabel: "Banks",
    noBanks: "No banks to choose from right now. Use bank transfer.",
    noBankMatch: "No bank matches that name.",
    ussdMethodLine: (bankName: string, fee: string) =>
      `USSD · ${bankName} · fee ${fee} included`,
    ussdMethodLineFree: (bankName: string) => `USSD · ${bankName}`,
    walletMethodLine: (balance: string) => `Gatepass wallet · balance ${balance}`,
    authTitle: (payeeName: string) => `Pay ${payeeName}`,
    authTitleBills: "Pay bills",
  },

  /** 36 · Confirm payment (PaymentAuth.dc.html) */
  auth: {
    enterPin: "Enter your app PIN",
    pay: (amount: string) => `Pay ${amount}`,
    // Not designed (TEN-171).
    wrongPin: (triesLeft: number | undefined) =>
      triesLeft === undefined
        ? "That PIN doesn’t match."
        : `That PIN doesn’t match. ${plural(triesLeft, "try", "tries")} left.`,
    pinLocked: (time: string) =>
      `PIN locked until ${time}. Use bank transfer or try later.`,
    pinLockedNoTime: "PIN locked. Use bank transfer or try later.",
    checking: "Checking your PIN",
    paying: "Paying",
    needsInternet: "Payments need internet",
  },

  /** Not designed (TEN-186, G-10): "Pay with" for an electricity purchase. */
  methodSheet: {
    title: "Pay with",
    authTitle: "Buy power",
    pay: (amount: string) => `Pay ${amount}`,
    loadingLabel: "Loading the ways to pay",
    error: "We couldn’t load the ways to pay. Try again.",
  },

  /** 37 · Bank transfer pending (Transfer.dc.html) */
  transfer: {
    title: "Pay by transfer",
    sendExactly: "Send exactly",
    copyAmount: "Copy amount",
    amountCopied: "Amount copied",
    bank: "Bank",
    accountNumber: "Account number",
    accountName: "Account name",
    copy: "Copy",
    copied: "Copied",
    copyAccountNumber: "Copy account number",
    onlyForYou: "This account is only for you. No fee on transfers.",
    waitingTitle: "Waiting for your transfer",
    waitingBody: (countdown: string) =>
      `We’ll confirm automatically. Account expires in ${countdown}.`,
    ussdHint: (dialString: string) =>
      ({
        before: "No data? Dial ",
        dialString,
        after: " from your bank line to pay by USSD.",
      }) as const,
    sent: "I’ve sent the money",
    useAnotherMethod: "Use another method",
    // Not designed (TEN-172).
    checkingTitle: "Checking with the bank…",
    checkingBody: "This takes a few seconds.",
    stillWaitingTitle: "Still waiting. Transfers can take a few minutes.",
    stillWaitingBody: (countdown: string) =>
      `We’ll confirm automatically. Account expires in ${countdown}.`,
    processingTitle: "Confirming your payment",
    processingBody: "The bank has it. This takes a moment.",
    expiredTitle: "This account has expired",
    expiredBody: "No money was taken. Start again to get a new account.",
    startAgain: "Start again",
    offline: "No internet. We’ll keep checking when you’re back.",
    notCancellable:
      "This payment is already on its way, so it can’t be changed now.",
    loadingLabel: "Loading the payment",
    errorTitle: "We couldn’t load this payment",
    noAccount: "We couldn’t get an account for this payment. Start again.",
    statusLabel: "Payment status",
  },

  /** Not designed (TEN-173, G-07): waiting for a USSD payment, on the layout of 37. */
  ussd: {
    title: "Pay by USSD",
    dialThisCode: "Dial this code",
    amount: (amount: string) => `to pay ${amount}`,
    copy: "Copy",
    copied: "Copied",
    copyCode: "Copy code",
    call: "Call",
    hint: "Dial from the phone line linked to your bank, then follow the steps.",
    waitingTitle: "Waiting for your bank",
    waitingBody: "We’ll confirm automatically.",
    expiredTitle: "This code has expired",
    expiredBody: "No money was taken. Start again to get a new code.",
    noCode: "We couldn’t get a code for this payment. Start again.",
    cannotDial: "We couldn’t open the dialler. Copy the code and dial it.",
  },

  /** 38 · Rent paid receipt (PaySuccess.dc.html) */
  success: {
    heading: "Rent paid, receipt saved",
    // Not designed (TEN-174): a payment without rent, or with other bills.
    headingBills: "Bills paid, receipts saved",
    paidUntil: (date: string) => `Paid until ${date}`,
    receiptLabel: "Receipt",
    reference: "Reference",
    qrLabel: "Receipt verification QR",
    fee: "Fee",
    feeFree: "Free",
    paidWith: "Paid with",
    payee: "To",
    sameReceipt: (landlordName: string) =>
      `${landlordName} got the same receipt`,
    shareReceipt: "Share receipt",
    done: "Done",
    // Not designed: the receipt is still being written, or could not be read.
    receiptLoading: "Loading your receipt",
    receiptLater:
      "Your payment went through. The receipt will be in Payments in a moment.",
    total: "Total",
    loadingLabel: "Loading the payment",
  },

  /** 39 · Payment failed (PaymentFailed.dc.html) */
  failed: {
    heading: "Payment didn’t go through",
    // TEN-175: the design's second sentence, shown only when the payment
    // answer says so (`notDebited: true`).
    notDebited: "No money left your account.",
    // TEN-175: shown while the answer does not say either way.
    maybeDebited:
      "If you were debited, your bank reverses it within 24 hours or we credit your wallet.",
    fallbackReason: "Your bank didn’t complete the payment.",
    amount: "Amount",
    paidWith: "Paid with",
    reference: "Reference",
    status: "Status",
    statusNotCharged: "Failed · not charged",
    // The design's status without its second half, while the debit is unknown.
    statusFailedUnknown: "Failed",
    tipLead: "Tip:",
    tipBody: " bank transfer has no daily limit for rent and is free.",
    payByTransfer: "Pay by bank transfer",
    chooseAnother: "Choose another way to pay",
    getHelp: "Get help",
    // Proposed copy: the "Trace" part (TEN-175); the design has no draft.
    helpDraft: (reference: string, traceId?: string) =>
      traceId
        ? `My payment didn’t go through. Reference: ${reference}. Trace: ${traceId}`
        : `My payment didn’t go through. Reference: ${reference}`,
    // TEN-175: the amount sent was not the amount asked for.
    mismatchHeading: "We received a different amount",
    mismatchBody: (received: string, total: string) =>
      `We received ${received}, not ${total}. It’s in your Gatepass wallet.`,
    // Not designed: money that arrived after the payment had ended, or an
    // answer that does not say how much arrived (platform D-11).
    inWalletHeading: "Your money is in your wallet",
    lateBody: (received: string) =>
      `We received ${received} after this payment had ended. It’s in your Gatepass wallet.`,
    inWalletBody: "The money you sent is in your Gatepass wallet.",
    mismatchStatus: "In your wallet",
    payFromWallet: "Pay from wallet",
    transferFailed: "We couldn’t start a bank transfer. Try again.",
    loadingLabel: "Loading the payment",
  },

  /** 40 · Payment history (History.dc.html) */
  history: {
    title: "Payments",
    subtitle: (unitLabel: string) =>
      unitLabel === "" ? "All receipts" : `${unitLabel} · all receipts`,
    export: "Export",
    exportLabel: "Export statement",
    summaryLabel: (year: number) => `${year} summary`,
    paidIn: (year: number) => `Paid in ${year}`,
    onTime: (count: number, total: number) => `${count} of ${total} on time`,
    split: (rent: string, estate: string, power: string) =>
      `Rent ${rent} · estate ${estate} · power ${power}`,
    chartAxis: ["Jan", "Apr", "Jul", "Oct", "Dec"],
    chartLabel: (monthName: string) => `Payments by month. Most paid in ${monthName}.`,
    chartLabelEmpty: "Payments by month. Nothing paid yet.",
    monthNames: [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ],
    filterLabel: "Filter payments",
    filter: {
      ALL: "All",
      RENT: "Rent",
      SERVICE_CHARGE: "Service charge",
      ELECTRICITY: "Electricity",
    },
    status: {
      successful: "Successful",
      pending: "Pending",
      refunded: "Refunded",
      // Not designed.
      reversed: "Reversed",
      failed: "Failed",
      offApp: (methodName: string) => `${methodName} · confirmed`,
    },
    rowSubtitle: (day: string, detail: string) => `${day} · ${detail}`,
    // Not designed (TEN-178).
    reported: "Reported",
    rowLabel: (title: string, amount: string, status: string) =>
      `${title}, ${amount}, ${status}`,
    emptyTitle: "No payments yet",
    emptyBody: "Receipts appear here as soon as you pay.",
    emptyFilter: (filterName: string) =>
      `No ${filterName.toLowerCase()} payments`,
    memberNoAccess: "Only the tenant can see payments.",
    loadingLabel: "Loading payments",
    loadingMore: "Loading more payments",
    errorTitle: "We couldn’t load your payments",
    listLabel: (year: string) => `Payments in ${year}`,
    // Not designed: what the phone kept, shown when the list cannot load
    // ("Your receipts and tokens" on 30 · No internet).
    savedHeading: "Saved on this phone",
    savedListLabel: "Receipts and tokens saved on this phone",
    savedToken: "Electricity token",
    savedTokenDetail: (day: string, units: string) => `${day} · ${units} kWh`,
  },

  /** Not designed (TEN-179): the statement export sheet of 40. */
  exportSheet: {
    title: "Export statement",
    periodLabel: "Period",
    period: {
      THIS_YEAR: "This year",
      LAST_YEAR: "Last year",
      CUSTOM: "Custom",
    },
    from: "From",
    until: "To",
    datePlaceholder: "Choose a date",
    dateMissing: "Choose both dates",
    dateOrder: "The first date must be before the last",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    formatLabel: "Format",
    format: { PDF: "PDF", CSV: "CSV" },
    submit: "Export",
    preparing: "Preparing your statement…",
    ready: "Your statement is ready.",
    open: "Open statement",
    failed: "Couldn’t prepare the statement. Try again.",
    needsInternet: "Needs internet",
    // Proposed copy: the emailed copy of a statement (PLT-244).
    emailCopy: "Also email me a copy",
    readyAndEmailed: "Your statement is ready. We’ve emailed you a copy.",
    noEmailAddress:
      "Add an email address in your profile to get a copy by email.",
    emailUndeliverable:
      "Emails to your address aren’t getting through. Check it in your profile.",
  },

  /** 41 · Receipt (ReceiptDetail.dc.html) */
  receipt: {
    title: "Receipt",
    report: "Report",
    eyebrow: "Gatepass receipt",
    pill: { paid: "Paid", refunded: "Refunded", voided: "Voided" },
    // Not designed: several bills on one receipt.
    purposeMany: (firstLabel: string, otherCount: number) =>
      `${firstLabel} + ${otherCount} more`,
    reference: "Reference",
    date: "Date",
    payer: "From",
    payee: "To",
    property: "Property",
    covers: "Covers",
    method: "Method",
    fee: "Fee",
    cashMethod: (methodName: string) => `${methodName} · confirmed by both`,
    paidUntil: (date: string) => `Paid until ${date}`,
    coversPeriod: (fromDate: string, toDate: string) =>
      `${fromDate} – ${toDate}`,
    qrLabel: "Receipt verification QR",
    qrNote:
      "Anyone can scan this to check the receipt is real. Signed by both parties’ ledger.",
    share: "Share",
    pdf: "PDF",
    shareMessage: (
      purpose: string,
      amount: string,
      reference: string,
      verifyUrl: string,
    ) =>
      `Gatepass receipt: ${purpose}, ${amount}. Reference ${reference}. Check it here: ${verifyUrl}`,
    // Not designed (TEN-180).
    reported: (status: string) => `You reported this payment · ${status}`,
    disputeStatus: {
      WAITING_FOR_LANDLORD: "Waiting for landlord",
      ESCALATED: "With Gatepass support",
      IN_REVIEW: "With Gatepass support",
      RESOLVED: "Resolved",
      CLOSED: "Closed",
    },
    notFound: "We can’t find this receipt.",
    savedCopy: (savedTime: string) =>
      `You’re offline. Showing the receipt saved ${savedTime}.`,
    pdfFailed: "We couldn’t open the PDF. Try again.",
    shareFailed: "We couldn’t open the share sheet.",
    needsInternet: "Needs internet",
    loadingLabel: "Loading the receipt",
    errorTitle: "We couldn’t load this receipt",
  },
} as const;

/** "Service charge · Q1" → "service charge · Q1", for "Add service charge · Q1". */
function lowerFirst(label: string): string {
  return label.charAt(0).toLowerCase() + label.slice(1);
}
