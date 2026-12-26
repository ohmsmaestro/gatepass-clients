/**
 * 16 · Tenant home (Main.dc.html), 30 · No internet (Offline.dc.html) and
 * the unit switcher sheet. Design copy is verbatim; strings for states the
 * design does not draw come from docs/01-tenant-app/TICKETS.md (TEN-140 to
 * TEN-143, TEN-152) and are marked "Not designed".
 */
export const homeCopy = {
  /** Tab bar labels are in the navigation map; this names the bar. */
  tabsLabel: "Tabs",

  header: {
    avatarLabel: "Me",
    greeting: (greeting: string, firstName: string) =>
      firstName ? `${greeting}, ${firstName}` : greeting,
    unitChip: (unitLabel: string, estateName: string) =>
      `${unitLabel} · ${estateName}`,
    switchHomeLabel: (homeLabel: string) => `${homeLabel}. Switch home`,
    notificationsLabel: (unreadCount: number) =>
      unreadCount > 0
        ? `Notifications, ${unreadCount} new`
        : "Notifications",
  },

  walkIn: {
    cardLabel: "Someone is at the gate",
    gateLine: (gateName: string) => `${gateName} · no pass`,
    title: (visitorName: string) => `${visitorName} is at the gate`,
    // "Says: he's the plumber · Musa is with them". The words are the
    // guard's (`purposeText`); without them, the kind of visit (TEN-142).
    detail: (purpose: string, guardFirstName: string) =>
      `Says: ${purpose} · ${guardFirstName} is with them`,
    purpose: {
      VISITOR: "visitor",
      DELIVERY: "delivery",
      ARTISAN: "artisan",
      DRIVER: "driver",
    },
    decline: "Decline",
    letIn: "Let in",
    letInResult: (firstName: string, gateName: string) =>
      `${firstName} was let in · ${gateName} notified`,
    declinedResult: (firstName: string, gateName: string) =>
      `${firstName} was declined · ${gateName} notified`,
    callingYou: "Calling you now",
    callingHousehold: "Calling your household",
    countdownLabel: (countdown: string) => `${countdown} until we call you`,
    alreadyAnsweredBy: (answeredBy: string, firstName: string) =>
      `${answeredBy} already answered for ${firstName}`,
    alreadyAnswered: "Already answered",
    expired: (gateName: string, firstName: string) =>
      `No answer was sent · ${gateName} turned ${firstName} away`,
    sendFailed: "Couldn't send. Answer the call or tap to retry",
    openRequestLabel: (visitorName: string) =>
      `${visitorName} is at the gate. Open the request`,
  },

  rent: {
    cardLabel: "Rent",
    title: (year: number) => `Rent for ${year}`,
    tenancyLink: "Tenancy ›",
    due: (dueDate: string, landlordName: string | null) =>
      landlordName ? `Due ${dueDate} · ${landlordName}` : `Due ${dueDate}`,
    daysLeft: "days left",
    // Not designed: the rent is past its due date.
    daysOverdue: "days late",
    progressLabel: (daysUsed: number, daysInPeriod: number) =>
      `${daysUsed} of ${daysInPeriod} days used`,
    paidUntil: (date: string) => `Paid until ${date}`,
    remindersOn: "Reminders on",
    remindersOff: "Reminders off",
    payRent: "Pay rent →",
    hiddenAmount: "••••",
    // Not designed: what a screen reader says for a masked amount
    // ("Hide balances on home" / "Tap to reveal amounts", 52).
    hiddenAmountLabel: "Amount hidden. Tap to show amounts.",
  },

  quickActions: {
    groupLabel: "Quick actions",
    newPass: "New pass",
    event: "Event",
    power: "Power",
    bills: "Bills",
  },

  today: {
    heading: "Your home today",
    visitorsLabel: "Visitors today",
    insideNow: (insideCount: number) => `${insideCount} inside now`,
    powerLabel: "Power left",
    powerValue: (kilowattHours: string) => `${kilowattHours} kWh`,
    powerDays: (dayCount: number) =>
      dayCount === 1 ? "About 1 day" : `About ${dayCount} days`,
    addMeter: "Add meter",
    // Not designed: the Power cell before a meter is added.
    noMeterValue: "—",
    billsLabel: "Bills due",
    billsNext: (dueDate: string) => `Next ${dueDate}`,
    // Not designed: nothing is due, and the home's bills are not known yet.
    billsNothingDue: "Nothing due",
    billsUnknown: "—",
  },

  expected: {
    heading: "Expected today",
    allPasses: "All passes",
    listLabel: "Expected today",
    // Not designed (TEN-141).
    empty: "No one expected today",
    makePass: "Make a pass",
    // Not designed: more are expected today than Home lists (the first 20).
    more: "More expected today · see all passes",
    status: {
      expected: "Expected",
      inside: "Inside",
      onSite: "On site",
      left: "Left",
      recurring: "Recurring",
      paused: "Paused",
      revoked: "Revoked",
      expired: "Expired",
      ended: "Ended",
    },
  },

  notice: {
    cardLabel: "Estate notice",
    source: (estateName: string, relativeDay: string) =>
      `From ${estateName} · ${relativeDay}`,
  },

  payments: {
    heading: "Recent payments",
    seeAll: "See all",
    listLabel: "Recent payments",
    // Not designed (TEN-141).
    empty: "No payments yet",
    debit: (amount: string) => `−${amount}`,
    credit: (amount: string) => `+${amount}`,
    refunded: "Refunded",
    reversed: "Reversed",
    subtitle: (day: string, detail: string | null) =>
      detail ? `${day} · ${detail}` : day,
  },

  // Proposed copy (wording of TEN-219 / TEN-218; not designed): the banners
  // of a paused or ending home.
  banners: {
    accessPaused: (estateName: string, unitLabel: string) =>
      `${estateName} has paused gate access for ${unitLabel}. Contact the estate office.`,
    accessPausedNoHome:
      "Your estate has paused gate access for this home. Contact the estate office.",
    tenancyEnds: (date: string) => `Tenancy ends on ${date}`,
  },

  states: {
    loadingLabel: "Loading your home",
    // Not designed (TEN-141).
    sectionRetry: "Couldn't load. Tap to retry",
    errorTitle: "We couldn't load your home",
    lastUpdated: (savedAt: string) => `Last updated ${savedAt}`,
    refreshFailed: "We couldn't refresh this.",
    // Not designed (TEN-203).
    noAccessTitle: (unitLabel: string) =>
      `You no longer have access to ${unitLabel}`,
    noAccessFallback: "You no longer have access to this home",
    // Invented: signed in without any home (the invite was skipped).
    noHomeTitle: "No home linked yet",
    noHomeBody: "Enter the invite code from your landlord to link your home.",
    joinHome: "Join a home",
    yourHomes: "Your homes",
  },

  /** 30 · No internet (Offline.dc.html) */
  offline: {
    banner: "No internet. Passes still work, payments will wait.",
    title: "Offline mode",
    worksHeading: "What still works",
    worksMakingPasses: "Making passes (signed on your phone)",
    worksSharingCodes: "Sharing codes by SMS",
    worksReceipts: "Your receipts and tokens",
    waitsForSignal: "Payments and gate requests wait for signal",
    queuedTitle: (guestName: string) => `Pass for ${guestName}`,
    queuedDetail: "Made offline · will sync when you're back",
    waitingChip: "Waiting",
    makePassOffline: "Make a pass offline",
    tryAgain: "Try again",
    openQueuedLabel: (guestName: string) =>
      `Pass for ${guestName}, waiting to sync. Open it`,
    stillOffline: "Still no internet.",
  },

  /** Not designed (G-09) · unit switcher sheet, TEN-143. */
  unitSwitcher: {
    title: "Your homes",
    homeLabel: (unitLabel: string, estateName: string) =>
      `${unitLabel} · ${estateName}`,
    owner: "Owner",
    household: "Household member",
    waitingForYou: "Invite waiting for you",
    activeLabel: "Current home",
    joinAnother: "Join another home",
    loadingLabel: "Loading your homes",
    retry: "Couldn't load. Tap to retry",
    close: "Close",
  },
} as const;
