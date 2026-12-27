/**
 * Copy for 133 · Payout account (Payout.dc.html), 134 · Payout account updated (PayoutChanged.dc.html) and 135 · Settlements (Settlements.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const payoutAccountCopy = {
  /** Not designed · rooted or jailbroken phone, before a payout account change (TICKETS LND-245). */
  deviceIntegrity: {
    // Proposed copy: the design has no warning for a rooted or jailbroken phone.
    title: "This phone may not be secure",
    // Proposed copy
    body: "This phone looks rooted or jailbroken. Other apps on it may be able to see what you type here.",
    // Proposed copy
    payoutAdvice:
      "If you can, change your payout account from a phone you trust.",
    // Proposed copy
    continueAnyway: "Continue anyway",
    // Proposed copy
    cancel: "Cancel",
  },

  /** 133 · Payout account (Payout.dc.html) */
  s133: {
    title: "Payout account",
    loading: "Loading your payout account",
    settlements: "Settlements",
    paidOutThisMonth: (compactAmount: string) =>
      `${compactAmount} paid out this month`,
    cardEyebrow: "Payout account",
    nameMatchesBvn: "✓ Name matches BVN",
    nameMatchesVerifiedName: "✓ Matches your verified name",
    scheduleFootnote: {
      NEXT_DAY: "Settles next business day",
      WEEKLY: "Paid every Monday",
      MONTHLY: "Paid on the 1st",
    },
    nothingPending: "Nothing pending",
    amountPending: (amount: string) => `${amount} pending`,
    changeAccount: "Change payout account",

    /** Minimum state: no payout account yet (TICKETS LND-191). */
    addAccount: "Add payout account",
    // Proposed.
    addAccountBody:
      "Add the bank account your rent settles to. The account name must match your verified name.",

    verification: "Verification",
    identityBvn: "BVN",
    identityNin: "NIN",
    // Proposed: the method of the identity check is not known in this run.
    identityUnknownMethod: "Identity",
    kycStatus: {
      VERIFIED: "Verified",
      // Proposed: the three states the design does not draw.
      PENDING: "Pending",
      FAILED: "Failed",
      NOT_STARTED: "Not started",
    },
    proofOfOwnership: "Proof of ownership",
    proofCount: (verifiedCount: number, totalCount: number) =>
      `${verifiedCount} of ${totalCount} ${totalCount === 1 ? "property" : "properties"}`,
    caretakerAccess: "Caretaker access",
    caretakerRecordsCash: (firstName: string) =>
      `${firstName} can record cash, not withdraw`,
    // Proposed: one caretaker who may not record cash.
    caretakerCannotWithdraw: (firstName: string) =>
      `${firstName} can help, not withdraw`,
    // Proposed: more than one caretaker.
    caretakersCannotWithdraw: "Caretakers can help, not withdraw",
    agentCount: (caretakerCount: number) =>
      caretakerCount === 1 ? "1 agent" : `${caretakerCount} agents`,

    statements: "Statements",
    // Proposed: what a screen reader says for the two statement buttons.
    statementLabel: (format: string) => `Download ${format} statement`,
    tenantApp: "Tenant app",
    estateConsole: "Estate console",
    // Proposed: the tenant app is not on this phone.
    tenantAppMissing: "The Gatepass app isn’t on this phone yet.",
    // Proposed: the browser could not be opened.
    consoleNotOpened: "We couldn’t open the estate console.",

    /** Edit state (TICKETS LND-192). */
    newAccount: "New account",
    bankLabel: "Bank",
    bankPlaceholder: "Choose your bank",
    accountNumberLabel: "Account number",
    matchStripBvn: (accountName: string) => `${accountName} · matches your BVN`,
    matchStripVerifiedName: (accountName: string) =>
      `${accountName} · matches your verified name`,
    matchLabelBvn: "matches your BVN",
    matchLabelVerifiedName: "matches your verified name",
    safetyLead: "For your safety:",
    safetyBody: (tenantCount: number) =>
      tenantCount === 1
        ? " payouts pause for 24 hours and your 1 tenant is told the account changed."
        : ` payouts pause for 24 hours and your ${tenantCount} tenants are told the account changed.`,
    // Proposed: the tenant count is not known.
    safetyBodyNoCount:
      " payouts pause for 24 hours and your tenants are told the account changed.",
    confirmWithPin: "Confirm with app PIN",
    cancel: "Cancel",

    /** Held state (TICKETS LND-192). */
    holdBanner: (maskedAccount: string, until: string) =>
      `${maskedAccount} is on a 24-hour hold until ${until}. Tenants have been notified.`,
    // Proposed: a hold that a password change started; tenants are not told.
    holdBannerPassword: (maskedAccount: string, until: string) =>
      `Payouts to ${maskedAccount} are on a 24-hour hold until ${until}.`,
    holdUntilToday: (time: string) => `${time} today`,
    holdUntilTomorrow: (time: string) => `${time} tomorrow`,
    // Proposed: a hold that ends later than tomorrow.
    holdUntilLater: (time: string, dayAndDate: string) =>
      `${time} on ${dayAndDate}`,
    // Proposed: under the disabled change button during a hold.
    changeAfterHold: "You can change the account when the hold ends.",
  },

  /** 134 · Payout account updated (PayoutChanged.dc.html) */
  s134: {
    heading: "Payout account updated",
    body: (bankName: string) =>
      `New rent goes to your ${bankName} account from now on. For safety, payouts are held for 24 hours after this change.`,
    // Proposed: the platform started no hold.
    bodyNoHold: (bankName: string) =>
      `New rent goes to your ${bankName} account from now on.`,
    account: "Account",
    accountValue: (bankName: string, lastFourDigits: string) =>
      `${bankName} ••${lastFourDigits}`,
    name: "Name",
    payoutsResume: "Payouts resume",
    done: "Done",
  },

  /** 135 · Settlements (Settlements.dc.html) */
  s135: {
    title: "Settlements",
    loading: "Loading settlements",
    paidOutIn: (monthName: string) => `Paid out in ${monthName}`,
    nextToday: (amount: string) => `Next: ${amount} today`,
    nextTomorrow: (amount: string) => `Next: ${amount} tomorrow`,
    // Proposed: the next payout is later than tomorrow.
    nextOn: (amount: string, dayAndMonth: string) =>
      `Next: ${amount} on ${dayAndMonth}`,
    recentPayouts: "Recent payouts",
    due: (dayAndMonth: string) => `Due ${dayAndMonth}`,
    // A payout that batches several units: "Service charge · 4 units".
    batchedUnits: (unitCount: number) => `${unitCount} units`,
    batchedTitle: (label: string, unitsText: string) =>
      `${label} · ${unitsText}`,
    // Proposed: a payout held after a payout-account change (D-14).
    heldUntil: (dayAndDate: string, time: string) =>
      `Held until ${dayAndDate}, ${time}`,
    // Proposed: the month's totals after reversals and refunds.
    netAfterReversals: (amount: string) => `Net ${amount} after reversals`,
    pendingTotal: (amount: string) => `${amount} pending`,
    status: {
      PAID_OUT: "Paid out",
      PENDING: "Pending",
      PROCESSING: "Pending",
      ON_HOLD: "On hold",
      FAILED: "Failed · retrying next business day",
      REVERSED: "Reversed",
    },
    /** Month switcher (not designed; TICKETS LND-194). */
    monthSwitcher: "Month",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    downloadStatement: "Download statement",
    emptyTitle: "No payouts yet",
    emptyBody: "Rent settles here after your first payment.",
    // Proposed: an earlier month with no payouts.
    emptyMonth: (monthAndYear: string) => `No payouts in ${monthAndYear}.`,
  },
};
