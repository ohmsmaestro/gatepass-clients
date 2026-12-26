/**
 * Copy for 144 · Change password (LandlordChangePassword.dc.html), 145 · Landlord password changed (LandlordPasswordChanged.dc.html), 146 · Help & support (LandlordHelp.dc.html), 147 · Privacy policy (LandlordPrivacyPolicy.dc.html) and 148 · Terms & conditions (LandlordTerms.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const settingsSupportCopy = {
  /** 144 · Change password (LandlordChangePassword.dc.html) */
  s144: {
    title: "Change password",
    currentPasswordLabel: "Current password",
    forgotIt: "Forgot it?",
    newPasswordLabel: "New password",
    confirmPasswordLabel: "Confirm new password",
    updatePassword: "Update password",
    // Error lines are from TICKETS LND-225; the design draws none.
    wrongCurrentPassword: "That’s not your current password.",
    passwordReused: "Choose a password you haven’t used before.",
    // Proposed: "Forgot it?" (the reset on 101 starts signed out).
    resetTitle: "Reset your password?",
    resetBody:
      "You’ll be signed out. Choose “Forgot password?” on the sign-in screen to set a new one.",
    resetConfirm: "Sign out and reset",
  },

  /** 145 · Landlord password changed (LandlordPasswordChanged.dc.html) */
  s145: {
    heading: "Password updated",
    body: "Use your new password next time you sign in. Other phones have been signed out.",
    // Not drawn: the single row of TICKETS LND-226 (D-14).
    payoutsResume: "Payouts resume",
    backToSettings: "Back to settings",
  },

  /** 146 · Help & support (LandlordHelp.dc.html) */
  s146: {
    title: "Help & support",
    searchPlaceholder: "Search help",
    landlordDesk: "Landlord desk",
    chatReply: (minutes: number) => `Chat · replies in ~${minutes} min`,
    callUs: "Call us",
    callHours: "8 am – 8 pm daily",
    commonQuestions: "Common questions",
    noResults: (searchText: string) => `No results for “${searchText}”`,
    footerTerms: "Landlord Terms",
    footerPrivacy: "Privacy notice",
    footerLicences: "Licences",
    footerSeparator: " · ",
    // Proposed.
    loading: "Loading help",
    // Proposed: the help content could not be loaded and none is saved.
    offlineBundled: "You’re offline. Showing the help saved in the app.",
    // Proposed: the phone has no dialler, WhatsApp or browser.
    callFailed: "We couldn’t open the phone app.",
    whatsAppFailed: "We couldn’t open WhatsApp.",
    linkFailed: "We couldn’t open that page.",
  },

  /** Not designed: one help article (TICKETS LND-227). */
  helpArticle: {
    stillStuck: "Still stuck?",
    chatWithUs: "Chat with us",
    // Proposed.
    loading: "Loading article",
    // Proposed: an article whose text lives on the website only.
    readOnWebsite: "Read this article on our website",
  },

  /**
   * Not designed: the five common questions of 146, shown when the help
   * content cannot be loaded. The questions are the design's; every answer
   * is proposed.
   */
  helpFallback: {
    rentReachesBank: {
      question: "When does rent reach my bank?",
      // Proposed.
      answer:
        "Rent your tenants pay in the app settles to your verified bank account the next business day.\n\nPayouts pause for 24 hours after a password or payout account change. Rent still comes in as normal and is paid out when the pause ends.",
    },
    automaticReminders: {
      question: "How do automatic reminders work?",
      // Proposed.
      answer:
        "Gatepass sends rent reminders to your tenants on the schedule shown under Reminders, so you don’t have to chase anyone yourself.\n\nReminders for a payment stop once it is paid.",
    },
    paidInCash: {
      question: "A tenant paid me in cash",
      // Proposed.
      answer:
        "Record the payment from your ledger. Your tenant is asked to confirm it.\n\nCash you record counts only once your tenant confirms it.",
    },
    inviteNotReceived: {
      question: "My tenant didn’t get the invite",
      // Proposed.
      answer:
        "Open Tenant invites and check the phone number on the invite. You can resend an invite that is waiting or has expired.\n\nIf the number is wrong, cancel the invite and send a new one.",
    },
    paymentDisputed: {
      question: "A tenant disputed a payment",
      // Proposed.
      answer:
        "Open the dispute from your ledger, read what your tenant said and answer it.\n\nIf you and your tenant disagree, Gatepass support may review the evidence.",
    },
  },

  /** Not designed: support chat (TICKETS LND-227). */
  supportChat: {
    // The name of the chat tile on 146.
    title: "Landlord desk",
    send: "Send",
    // Proposed.
    composerLabel: "Message",
    composerPlaceholder: "Write a message",
    emptyTitle: "How can we help?",
    emptyBody: "Send us a message and the landlord desk will reply here.",
    agentOnline: (firstName: string) => `${firstName} is online`,
    agentAssigned: (firstName: string) => `You’re chatting with ${firstName}`,
    loading: "Loading messages",
    sentByYou: (messageBody: string, time: string) =>
      `You, ${time}: ${messageBody}`,
    sentBySupport: (messageBody: string, time: string) =>
      `Support, ${time}: ${messageBody}`,
    // Proposed: the chat is switched off for this build.
    whatsAppTitle: "Chat with us on WhatsApp",
    whatsAppBody: "The landlord desk answers on WhatsApp.",
    openWhatsApp: "Open WhatsApp",
  },

  /**
   * Not designed: "Your data", opened from 142. The landlord design sends
   * data requests through support (147 section 6); the platform serves
   * them (platform SYSTEM_DESIGN section 7.2). Every line is proposed.
   */
  yourData: {
    title: "Your data",
    /** The row on 142. */
    settingsRow: "Your data",
    settingsRowDetail: "Get a copy or close your account",
    loading: "Loading your data request",
    exportHeading: "Copy of your data",
    exportBody:
      "Ask for a copy of what Gatepass holds about you: your profile, properties, tenancies and payment records. It comes as a PDF and a CSV and is kept for 7 days.",
    requestCopy: "Request a copy",
    requestNewCopy: "Request a new copy",
    exportRequested:
      "We’re preparing your copy. We’ll tell you when it’s ready.",
    exportAlreadyRequested:
      "You’ve asked for a copy recently. You can ask again 24 hours after it’s ready.",
    exportRequestFailed: "Couldn’t start your data export. Try again.",
    exportPreparing: "Your copy is being prepared.",
    exportReady: "Your copy is ready.",
    exportReadyUntil: (expiryDate: string) =>
      `Your copy is ready. It can be opened until ${expiryDate}.`,
    exportExpired: "Your last copy has expired. Request a new one.",
    exportFailed: "We couldn’t prepare your last copy. Request a new one.",
    openPdf: "Open PDF",
    openCsv: "Open CSV",
    exportOpenFailed: "We couldn’t open that file.",
    closureHeading: "Close your account",
    closureBody:
      "Closing your account signs you out everywhere. You have 7 days to sign in again and keep it; after that your details are erased. Financial records are kept for 6 years as the law requires.",
    /** `LandlordAccountDeletionRequest.reason`; the choice is optional. */
    reasonLabel: "Why are you leaving? (optional)",
    reasonPlaceholder: "Choose a reason",
    reasons: {
      SOLD_PROPERTY: "I sold or no longer manage the property",
      TENANTS_NOT_ON_IT: "My tenants don’t use Gatepass",
      USING_ANOTHER_SERVICE: "I use another service",
      TOO_MANY_NOTIFICATIONS: "Too many notifications",
      PRIVACY: "Privacy concerns",
      OTHER: "Something else",
    },
    confirmLabel: (confirmWord: string) => `Type ${confirmWord} to confirm`,
    closeAccount: "Close my account",
    blockedTitle: "You can’t close your account yet",
    /** `DELETION_BLOCKED` with the blocker `ACTIVE_TENANCIES`. */
    blockedByTenancies:
      "You still have tenants or invites waiting. End every tenancy and cancel open invites, then close your account.",
    /** `DELETION_BLOCKED` with the blocker `UNPAID_SETTLEMENT`. */
    blockedByPayout:
      "A payout is still on its way to your bank. Close your account once it has arrived.",
    /** `DELETION_BLOCKED` with the blocker `OPEN_DISPUTE`. */
    blockedByDispute:
      "A payment report is still open. Close your account once it is settled.",
    closureScheduled: (date: string) =>
      `Your account will close on ${date}. Sign in before then to keep it.`,
    closureScheduledNoDate:
      "Your account is set to close. Sign in within 7 days to keep it.",
    pendingClosure: {
      title: (date: string) => `Your account is set to close on ${date}`,
      titleNoDate: "Your account is set to close",
      body: "Keep it to carry on using Gatepass. Nothing has been removed yet.",
      keep: "Keep my account",
      kept: "Your account is staying.",
      failed: "Couldn’t keep your account. Try again.",
    },
  },

  /** Not designed: "Licences" in the footer of 146 (TICKETS LND-227). */
  licences: {
    // Proposed.
    title: "Licences",
    // Proposed: the list could not be loaded and none is saved.
    unavailable:
      "We couldn’t load the open-source licences. Check your connection and try again.",
  },

  /** Shared by 147 and 148. */
  legalDocument: {
    lastUpdated: (date: string) => `Last updated ${date}`,
    questions: "Questions?",
    contactSupport: "Contact support",
    // Proposed.
    loading: "Loading document",
    // Proposed: the document could not be loaded and none is saved.
    offlineBundled: "You’re offline. Showing the copy saved in the app.",
  },

  /** 147 · Privacy policy (LandlordPrivacyPolicy.dc.html) */
  s147: {
    title: "Privacy policy",
    fallbackLastUpdated: "1 December 2026",
    sections: [
      {
        title: "What we collect",
        body: "Your name, phone number, BVN match result, payout account, properties and the tenancy and payment records you and your tenants create.",
      },
      {
        title: "What we never see",
        body: "Your BVN number after verification, your bank balance, or your tenants’ visitors and gate activity.",
      },
      {
        title: "How we use it",
        body: "To verify you, settle rent to your bank, send automatic reminders to your tenants and keep a shared ledger both sides can trust.",
      },
      {
        title: "Who we share it with",
        body: "Our licensed payment partner to move money, and your estate only to confirm which units you own. We never sell data or show adverts.",
      },
      {
        title: "Where it is kept",
        body: "In Nigeria, protected under the Nigeria Data Protection Act 2023. Financial records are kept for 6 years as the law requires.",
      },
      {
        title: "Your rights",
        body: "You can ask for a copy of your data, ask us to correct it, or close your account by contacting support.",
      },
    ],
  },

  /** 148 · Terms & conditions (LandlordTerms.dc.html) */
  s148: {
    title: "Terms & conditions",
    fallbackLastUpdated: "1 December 2026",
    sections: [
      {
        title: "Joining",
        body: "Landlords join only by invitation from their estate and must pass identity verification before receiving rent.",
      },
      {
        title: "Your units and tenants",
        body: "You may only add units your estate has assigned to you, and only invite tenants who actually live there.",
      },
      {
        title: "Rent and payouts",
        body: "Tenant payments settle to your verified bank account the next business day. Payouts pause for 24 hours after a password or payout account change.",
      },
      {
        title: "Automatic reminders",
        body: "Gatepass sends rent reminders to your tenants on the published schedule. You agree not to use the app to harass tenants.",
      },
      {
        title: "Cash and disputes",
        body: "Cash you record counts only once your tenant confirms it. If you and a tenant disagree, Gatepass support may review the evidence.",
      },
      {
        title: "Fees",
        body: "Bank transfers are free to tenants. USSD fees are shown before your tenant pays.",
      },
      {
        title: "Ending",
        body: "You can close your account once your tenancies have ended or moved to another landlord.",
      },
    ],
  },
};
