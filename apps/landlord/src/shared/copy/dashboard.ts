/**
 * Copy for 111 · Landlord dashboard (Landlord.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const dashboardCopy = {
  s111: {
    account: "Account",
    /** "Good morning, Emeka": the artboard's honorific is replaced by the first name. */
    greeting: (greeting: string, firstName: string) =>
      firstName.length > 0 ? `${greeting}, ${firstName}` : greeting,
    portfolioLink: (propertyCount: number, unitCount: number) =>
      `${propertyCount} ${propertyCount === 1 ? "property" : "properties"} · ${unitCount} ${unitCount === 1 ? "unit" : "units"}`,
    notifications: "Notifications",
    notificationsUnread: (unreadCount: number) =>
      `Notifications, ${unreadCount} new`,
    addProperty: "Add property",

    collections: "Collections",
    /** "Collected · Dec 2026": the cycle is the month the figures count. */
    collectedCycle: (cycleLabel: string) => `Collected · ${cycleLabel}`,
    // Proposed: the cycle key could not be read.
    collected: "Collected",
    ledger: "Ledger",
    percent: (percent: number) => `${percent}%`,
    expectedFrom: (expectedAmount: string, occupiedCount: number) =>
      `of ${expectedAmount} expected from ${occupiedCount} occupied ${occupiedCount === 1 ? "unit" : "units"}`,
    paidCount: (unitCount: number) => `${unitCount} paid`,
    partPaidCount: (unitCount: number) => `${unitCount} part-paid`,
    owingCount: (unitCount: number) => `${unitCount} owing`,
    barLabel: (paidCount: number, partPaidCount: number, owingCount: number) =>
      `${paidCount} paid, ${partPaidCount} part-paid, ${owingCount} owing`,
    nextPayoutTo: (bankMasked: string) => `Next payout to ${bankMasked}`,
    nextPayoutDetail: (amount: string, dayAndDate: string) =>
      `${amount} · ${dayAndDate}`,

    quickActions: "Quick actions",
    invite: "Invite",
    record: "Record",
    reminders: "Reminders",
    payouts: "Payouts",

    needsYou: "Needs you",
    itemCount: (itemCount: number) =>
      itemCount === 1 ? "1 item" : `${itemCount} items`,

    dueThisCycle: "Due this cycle",
    filterUnits: "Filter units",
    filterAll: "All",
    filterOwing: "Owing",
    filterPaid: "Paid",
    noRentDue: "No rent due this cycle.",
    nothingHere: "Nothing here.",
    tenantAndProperty: (tenantName: string, propertyName: string) =>
      `${tenantName} · ${propertyName}`,

    /** Not designed: the set-up checklist of TICKETS LND-145. */
    setup: {
      // Proposed: heading and label of the checklist card.
      title: "Finish setting up",
      verifyIdentity: "Verify your identity",
      addPayoutAccount: "Add your payout account",
      addPayoutAccountDetail: "Last step before you can collect rent.",
      addFirstProperty: "Add your first property",
      // Proposed: read by screen readers on a ticked step.
      stepDone: (stepTitle: string) => `${stepTitle}, done`,
    },
    /** Not designed: amber banner while a payout hold is active (LND-145). */
    payoutsResume: (dayDateAndTime: string) =>
      `Payouts resume ${dayDateAndTime}.`,

    /** Not designed: a caretaker who does not see the ledger (LND-206). */
    helpingRun: (propertyNames: string) =>
      `You’re helping run ${propertyNames}`,
    // Proposed: the caretaker has no property yet.
    helpingRunNoProperty: (landlordName: string) =>
      `You’re helping ${landlordName}`,
    // Proposed.
    helpingRunDetail: "Open Units to see the properties you look after.",
    // Proposed: joins two or more property names.
    and: "and",
    loading: "Loading your overview",
  },
} as const;
