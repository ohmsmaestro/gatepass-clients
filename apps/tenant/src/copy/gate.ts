/**
 * 27 · Walk-in approval (in-app request view) and 28 · Visit log. Design copy is verbatim; strings for states the design does not
 * draw come from docs/01-tenant-app/TICKETS.md and PRD.md.
 */
function visitCount(count: number): string {
  return count === 1 ? "1 visit" : `${count} visits`;
}

export const gateCopy = {
  /**
   * 27 · Walk-in approval on lock screen (Approval.dc.html): the in-app
   * request view (TEN-160) and the words the Home card shares with it.
   */
  walkIn: {
    headerTitle: "Gate request",
    loadingLabel: "Loading the gate request",
    title: (visitorName: string, gateName: string) =>
      `${visitorName} is at ${gateName}`,
    // "No pass. Says: he’s the plumber for House 12."
    body: (purpose: string, unitLabel: string) =>
      unitLabel
        ? `No pass. Says: ${purpose} for ${unitLabel}.`
        : `No pass. Says: ${purpose}.`,
    callLine: (countdown: string) =>
      `We'll call you in ${countdown}, then your household`,
    callingYou: "Calling you now. You can still answer here.",
    callingHousehold: "Calling your household. You can still answer here.",
    countdownLabel: (countdown: string) => `${countdown} until we call you`,
    // Read out every 15 seconds, not every second.
    countdownAnnouncement: (secondsLeft: number) =>
      `${secondsLeft} seconds until we call you`,
    decline: "Decline",
    letIn: "Let in",
    sendFailed: "Couldn't send your answer. Tap to retry, or answer the call.",
    photoLabel: (visitorName: string) =>
      `Photo of ${visitorName} taken at the gate. Tap to enlarge.`,
    closePhoto: "Close photo",
    youLetIn: (firstName: string) => `You let ${firstName} in`,
    youDeclined: (firstName: string) => `You declined ${firstName}`,
    guardHasAnswer: (guardFirstName: string, gateName: string) =>
      `${guardFirstName} at ${gateName} has your answer`,
    someoneLetIn: (answeredBy: string, firstName: string) =>
      `${answeredBy} already let ${firstName} in`,
    someoneDeclined: (answeredBy: string, firstName: string) =>
      `${answeredBy} already declined ${firstName}`,
    wasLetIn: (firstName: string) => `${firstName} was let in`,
    wasDeclined: (firstName: string) => `${firstName} was declined`,
    alreadyAnswered: "Already answered",
    ended: "This request has ended.",
    notFound: "This request is no longer available.",
    done: "Done",
  },

  /** 28 · Visit log (VisitLog.dc.html) */
  visitLog: {
    title: "Visit log",
    downloadLabel: "Download log",
    loadingLabel: "Loading the visit log",
    tilesLabel: "Visits this week",
    thisWeek: "This week",
    onSiteNow: "On site now",
    denied: "Denied",
    filterLabel: "Visitor type",
    filters: {
      ALL: "All",
      GUEST: "Guest",
      DELIVERY: "Delivery",
      STAFF: "Staff",
      WALK_IN: "Walk-in",
    },
    category: {
      GUEST: "Guest",
      EVENT_GUEST: "Event guest",
      DELIVERY: "Delivery",
      STAFF: "Staff",
      WALK_IN: "Walk-in",
    },
    today: "TODAY",
    yesterday: "YESTERDAY",
    undated: "TIME NOT RECORDED",
    walkInApproved: "Approved",
    walkInDeclined: "Declined",
    turnedAway: "Turned away",
    staffRecurring: "Recurring",
    overstayed: "Overstayed",
    minutesOnSite: (duration: string) => duration,
    inAt: (time: string) => `In ${time}`,
    outAt: (time: string) => `Out ${time}`,
    onSite: "On site",
    deniedAt: (time: string) => `Denied ${time}`,
    deniedNoTime: "Denied",
    unknownVisitor: "Unknown visitor",
    rowLabel: (name: string, meta: string, times: string) =>
      `${name}. ${meta}. ${times}`,
    footer:
      "Your landlord can't see this log. Estate security sees entries for safety only.",
    emptyTitle: "No visits yet",
    emptyBody: (unitLabel: string) =>
      unitLabel
        ? `Entries and exits for ${unitLabel} will show here.`
        : "Entries and exits for your home will show here.",
    emptyFilter: (typeLabel: string) => `No ${typeLabel} visits`,
    errorTitle: "We couldn’t load the visit log",
    loadingMore: "Loading more visits",
    loadMoreFailed: "Couldn’t load more. Tap to try again.",
    listLabel: (dayLabel: string, count: number) =>
      `${dayLabel}, ${visitCount(count)}`,
    exportSheetTitle: "Download log",
    exportPdf: "PDF",
    exportCsv: "CSV",
    exportPreparing: "Preparing your log…",
    exportFailed: "Couldn't prepare the log. Try again.",
  },
} as const;
