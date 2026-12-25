/**
 * Strings of the report and landlord-recorded-payment screens (42–45) and
 * the "recorded a payment" banner. Design copy is verbatim; names, amounts
 * and dates come from data. Lines marked "Not designed" have no drawing
 * and are written in the same voice.
 */
export const disputesCopy = {
  /** 42 · Report a problem (Dispute.dc.html) */
  dispute: {
    title: "Report a problem",
    intro:
      "Your landlord sees the report and can respond. Gatepass support steps in if you can’t agree within 5 days.",
    /** "Rent · 2026 · ₦1,650,000" */
    subjectLine: (subjectTitle: string, amount: string) =>
      `${subjectTitle} · ${amount}`,
    /** The words before the amount in the line above. */
    subjectPrefix: (subjectTitle: string) => `${subjectTitle} · `,
    /** "GP-RNT-2H7M4C · 4 Jan 2026" */
    referenceLine: (reference: string, paidOn: string) =>
      `${reference} · ${paidOn}`,
    whatsWrong: "What's wrong?",
    reasons: {
      WRONG_AMOUNT: "Wrong amount recorded",
      NOT_RECEIVED: "Landlord says it wasn’t received",
      CHARGED_TWICE: "Charged twice",
      OTHER: "Something else",
      // Not designed: the first reason when the report answers a payment
      // the landlord recorded (design gap 11).
      NOT_PAID: "I didn't pay this",
    },
    tellUsMore: "Tell us more",
    addScreenshot: "Add a bank alert screenshot",
    sendReport: "Send report",
    // Not designed: validation, the photo source sheet, the upload states
    // and the refusals.
    tellUsMoreRequired: "Tell us what happened so your landlord can respond.",
    photoSheetTitle: "Add a photo",
    takePhoto: "Take a photo",
    chooseFromLibrary: "Choose from your photos",
    photoName: "Screenshot",
    photoUploading: "Uploading…",
    photoReady: "Ready to send",
    photoFailed: "We couldn’t upload that photo.",
    photoRetry: "Try again",
    photoRemove: "Remove the screenshot",
    photoTooLarge: "That file is too big (max 5 MB).",
    photoWrongType: "Use a photo (JPG or PNG).",
    photoPermissionDenied:
      "Gatepass can’t open your photos. Allow access in your phone’s settings.",
    photoNotUsable: "We couldn’t use that photo. Add it again.",
    alreadyOpen: "This payment already has an open report.",
    alreadyAnswered: "You've already answered this.",
    answeredWithoutCase: "Report sent",
  },

  /** 43 · Report sent (DisputeSent.dc.html) */
  disputeSent: {
    heading: "Report sent",
    body: (landlordName: string) =>
      `We’ve flagged this payment for you and ${landlordName}. We’ll update you here within 2 working days.`,
    landlordFallback: "your landlord",
    caseLabel: "Case",
    statusLabel: "Status",
    paymentLabel: "Payment",
    flaggedUnchanged: "Flagged, unchanged",
    backToPayments: "Back to payments",
    chatWithSupport: "Chat with support",
    waitingForLandlord: "Waiting for landlord",
    // Not designed: every status after "Waiting for landlord", the
    // withdrawal and the loading and failure states (design gap 11).
    withSupport: "With Gatepass support",
    resolvedCorrected: "Resolved · record corrected",
    resolvedStands: "Resolved · record stands",
    withdrawn: "Withdrawn",
    resolved: "Resolved",
    headingWithSupport: "Report with support",
    headingResolved: "Report resolved",
    headingWithdrawn: "Report withdrawn",
    bodyWithSupport:
      "Gatepass support is looking at this report. We’ll update you here.",
    bodyCorrected: "The payment record was corrected.",
    bodyCorrectedTo: (amount: string) =>
      `The payment record was corrected to ${amount}.`,
    bodyStands: "The payment record stays as it was.",
    bodyWithdrawn: "You withdrew this report. The payment record stays as it was.",
    paymentCorrected: "Corrected",
    paymentUnchanged: "Unchanged",
    replyLabel: (landlordName: string) => `Reply from ${landlordName}`,
    replyLabelFallback: "Reply from your landlord",
    withdraw: "Withdraw report",
    withdrawTitle: "Withdraw this report?",
    withdrawBody: "The case closes and the payment record stays as it is.",
    withdrawConfirm: "Withdraw report",
    withdrawCancel: "Keep report",
    withdrawnToast: "Report withdrawn",
    loading: "Loading your report",
    loadFailedTitle: "We couldn’t load this report",
    /** Prefilled in the support composer, never sent automatically. */
    supportDraft: (caseReference: string) => `About case ${caseReference}: `,
  },

  /** 44 · Confirm a payment (ConfirmCash.dc.html) */
  confirmCash: {
    title: "Confirm payment",
    recordedPayment: (recordedByName: string) =>
      `${recordedByName} recorded a payment`,
    didYouPay: "Did you pay this?",
    /** "Cash · 14 Dec 2026" */
    methodAndDate: (method: string, receivedOn: string) =>
      `${method} · ${receivedOn}`,
    methods: { CASH: "Cash", TRANSFER: "Transfer", CHEQUE: "Cheque" },
    forLabel: "For",
    balanceAfter: "Your balance after",
    receiptPhotoFromLandlord: "Receipt photo from landlord",
    // Not designed: the line when a caretaker recorded the payment.
    receiptPhotoFromCaretaker: "Receipt photo from caretaker",
    caution:
      "Only confirm money you actually paid. If it's wrong, it gets flagged and nothing changes.",
    confirm: "Yes, I paid this",
    reject: "No, that's not right",
    // Not designed: the states around the decision.
    alreadyAnswered: "You've already answered this.",
    removed: (recordedByName: string) => `${recordedByName} removed this record.`,
    viewLedger: "View ledger",
    needsInternet: "Payments need internet",
    loading: "Loading the payment",
    loadFailedTitle: "We couldn’t load this payment",
    openPhoto: "Open the receipt photo",
    closePhoto: "Close the photo",
    photoUnavailable: "We couldn’t load the photo. Tap to try again.",
  },

  /** 45 · Payment confirmed (CashConfirmed.dc.html) */
  cashConfirmed: {
    heading: "Payment confirmed",
    /** "The ₦900,000 cash payment is now in your shared ledger…" */
    body: (amount: string, method: string) =>
      `The ${amount} ${method} payment is now in your shared ledger as confirmed by both of you.`,
    methods: { CASH: "cash", TRANSFER: "transfer", CHEQUE: "cheque" },
    balanceFor: (year: string) => `Balance for ${year}`,
    // Not designed: the label when the rent year cannot be read.
    balanceFallback: "Balance",
    nextInstalment: "Next instalment",
    viewLedger: "View ledger",
  },

  /** The amber banner over the Payments tab and Home. Not designed. */
  offAppBanner: {
    /** "Emeka Okafor recorded ₦900,000 · Confirm" */
    message: (recordedByName: string, amount: string) =>
      `${recordedByName} recorded ${amount} · Confirm`,
  },
} as const;
