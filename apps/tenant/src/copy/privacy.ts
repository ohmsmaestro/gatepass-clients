/**
 * 60 · Privacy & data, 61 · Data export requested, 62 · Delete account,
 * the refund account, 63 · Account deleted and the legal document viewer.
 * Design copy is verbatim; strings for states the design does not draw come from docs/01-tenant-app/TICKETS.md and PRD.md.
 */
export const privacyCopy = {
  /** 60 · Privacy & data (Privacy.dc.html) */
  privacy: {
    title: "Privacy & data",
    whoSeesWhatLead: "Who sees what.",
    whoSeesWhatBody:
      " Your landlord sees payments and tenancy terms, never your visitors. Estate security sees entries, never rent.",
    consentsHeading: "CONSENTS",
    consents: {
      GATE_PHOTOS: {
        title: "Visitor photos at the gate",
        detail: "Deleted after 30 days",
      },
      RENT_HISTORY_REPORT: {
        title: "Rent history report",
        detail: "Lets you share your on-time record",
      },
      PRODUCT_NEWS: {
        title: "Product news",
        detail: "Occasional emails, no adverts",
      },
    },
    gatePhotosOff: (estateName: string) =>
      `Photos are hidden from you. ${estateName}'s own security rule still applies.`,
    gatePhotosOffNoEstate:
      "Photos are hidden from you. Your estate's own security rule still applies.",
    rightsHeading: "YOUR RIGHTS UNDER THE NDPA",
    downloadData: "Download my data",
    downloadDataDetail: "Payments, passes, receipts, log",
    correctData: "Correct my data",
    correctDataDetail: "Ask us to fix something",
    correctDataDraft: "I'd like to correct my data: ",
    privacyNotice: "Privacy notice",
    privacyNoticeDetail: "How we handle your data",
    deleteAccount: "Delete my account",
    deleteAccountDetail: "Receipts kept as the law requires",
    loadingLabel: "Loading your consents",
    consentsErrorTitle: "We couldn’t load your consents",
    saveFailed: "Couldn’t save that. Try again.",
    /** Not designed: a consent the platform will not let go while the account is active. */
    consentRequired: "That consent can’t be turned off while your account is active.",
  },

  /** Not designed: confirm sheet before 61 (TEN-206). */
  exportConfirm: {
    title: "Prepare a copy of your data?",
    /** Not designed: the sheet's body, from the facts drawn on 61. */
    body: "We’ll send you a download link within 24 hours. The link works for 7 days.",
    confirm: "Prepare my data",
    cancel: "Not now",
    failed: "Couldn’t start your data export. Try again.",
  },

  /** 61 · Data export requested (DataExport.dc.html) */
  dataExport: {
    heading: "Your data is being prepared",
    body: "We’ll send a download link to WhatsApp and email within 24 hours. The link works for 7 days.",
    bodyNoEmail:
      "We’ll send a download link to WhatsApp within 24 hours. The link works for 7 days.",
    /** Not designed: the request the platform already holds is ready, expired or failed. */
    readyHeading: "Your data is ready",
    readyBody: (expiryDate: string) =>
      `We sent the download link to you. It works until ${expiryDate}.`,
    readyBodyNoDate: "We sent the download link to you.",
    /** Not designed: the finished export can be opened from the app too. */
    downloadPdf: "Download PDF",
    downloadCsv: "Download CSV",
    downloadFailed: "We couldn’t open the file. Try again.",
    includesLabel: "Includes",
    includesValue: "Payments, receipts, passes, visit log",
    formatLabel: "Format",
    formatValue: "PDF and CSV",
    backToPrivacy: "Back to privacy",
  },

  /** 62 · Delete account (DeleteAccount.dc.html) */
  deleteAccount: {
    title: "Delete account",
    warningLead: "This can't be undone.",
    warningOwner: (unitLabel: string) =>
      ` Your passes stop working and household members lose access to ${unitLabel}.`,
    warningOwnerNoHome:
      " Your passes stop working and household members lose access to your home.",
    warningMember: (unitLabel: string) => ` You lose access to ${unitLabel}.`,
    warningMemberNoHome: " You lose access to your home.",
    impactLabel: "What happens",
    activePassesLabel: "Active passes",
    activePassesValue: (count: number) =>
      count === 0 ? "None" : `${count} will be cancelled`,
    walletLabel: "Wallet balance",
    walletRefundFirst: (amount: string) => `${amount} · refund first`,
    walletRefundTo: (amount: string, account: string) =>
      `${amount} · to ${account}`,
    walletOpenLabel: (amount: string) =>
      `Wallet balance, ${amount}. Choose where to refund it.`,
    receiptsLabel: "Receipts",
    receiptsValue: "Kept 6 years (law)",
    tenancyRecordLabel: "Tenancy record",
    tenancyRecordValue: "Landlord keeps a copy",
    unknownValue: "—",
    reasonHeading: "WHY ARE YOU LEAVING? (OPTIONAL)",
    reasonGroupLabel: "Why are you leaving?",
    reasons: {
      MOVED_OUT: "I moved out",
      TOO_MANY_NOTIFICATIONS: "Too many notifications",
      LANDLORD_NOT_ON_IT: "Landlord not on it",
      PRIVACY: "Privacy",
      OTHER: "Other",
    },
    confirmLabel: "Type DELETE to confirm",
    confirmWord: "DELETE",
    submit: "Delete my account",
    refundNeeded: "Choose where to refund your wallet balance first.",
    blockedTitle: "We can’t delete your account yet",
    nameMismatch: "That account isn't in your name.",
    stepUpTitle: "Confirm it’s you",
    loadingLabel: "Loading what will change",
  },

  /** Not designed (G-16): where the wallet balance goes before deletion. */
  refundAccount: {
    title: "Refund account",
    heading: (amount: string) => `Where should we send your ${amount}?`,
    headingNoAmount: "Where should we send your wallet balance?",
    bankLabel: "Bank",
    bankPlaceholder: "Choose your bank",
    bankSheetTitle: "Choose your bank",
    bankSearchLabel: "Search banks",
    banksLoading: "Loading banks",
    banksLoadFailed: "We couldn’t load the banks.",
    bankNoMatch: (searchText: string) => `No bank matches “${searchText}”.`,
    bankMicrofinance: "Microfinance bank",
    accountNumberLabel: "Account number",
    accountNumberInvalid: "Enter the 10-digit account number.",
    note: "The account must be in your name.",
    save: "Save",
    checking: "Checking the account",
    accountNotFound: "We couldn’t find that account. Check the number and bank.",
    nameMismatch: "That account isn't in your name.",
    providerUnavailable:
      "We can’t check accounts right now. Try again in a moment.",
    accountLabel: (bankName: string, lastFour: string) =>
      `${bankName} •••• ${lastFour}`,
  },

  /** 63 · Account deleted (AccountDeleted.dc.html) */
  accountDeleted: {
    heading: "Account deleted",
    bodyWithRefund: (amount: string, account: string) =>
      `We’ve cancelled your passes and refunded ${amount} to ${account}. Thanks for using Gatepass.`,
    /** The refund clause without an account label (the platform did not echo one). */
    bodyWithRefundNoAccount: (amount: string) =>
      `We’ve cancelled your passes and refunded ${amount}. Thanks for using Gatepass.`,
    body: "We’ve cancelled your passes. Thanks for using Gatepass.",
    backToStart: "Back to start",
  },

  /** Not designed (TEN-208): sign-in during the 7-day grace period. */
  pendingDeletion: {
    title: (date: string) => `Your account is set to be deleted on ${date}`,
    titleNoDate: "Your account is set to be deleted",
    body: "Keep it to carry on using Gatepass. Nothing has been removed yet.",
    keep: "Keep my account",
    signOut: "Sign out",
    kept: "Your account is staying.",
    failed: "Couldn’t keep your account. Try again.",
  },

  /** Not designed (G-15): Terms and Privacy notice, read in the app. */
  legal: {
    fallbackTitle: "Terms & policies",
    documents: {
      TERMS: "Terms",
      PRIVACY: "Privacy notice",
      LANDLORD_TERMS: "Landlord terms",
      ESTATE_TERMS: "Estate terms",
      LICENCES: "Licences",
    },
    versionLine: (version: string, effectiveDate: string) =>
      `Version ${version} · effective ${effectiveDate}`,
    loadingLabel: "Loading the document",
    offline: "Connect to read this.",
    loadFailedTitle: "We couldn’t load this document",
    // Proposed copy: the generated open-source list (TEN-209) is not designed.
    licencesIntro: (packageCount: number) =>
      `Gatepass is built with ${packageCount} open-source packages. Each is used under the licence named beside it.`,
    licenceLine: (version: string, licence: string) =>
      `${version} · ${licence}`,
  },
} as const;
