/**
 * 29 · Notifications, 57 · Notifications (settings) and the push words. Design copy is verbatim; strings for states the design does not
 * draw come from docs/01-tenant-app/TICKETS.md and PRD.md.
 */
export const notificationsCopy = {
  /** 29 · Notifications (Notifications.dc.html) */
  inbox: {
    title: "Notifications",
    markAllRead: "Mark all read",
    tabsLabel: "Notification type",
    tabs: { ALL: "All", GATE: "Gate", MONEY: "Money" },
    today: "TODAY",
    earlier: "EARLIER",
    loadingLabel: "Loading notifications",
    unread: "Unread",
    payRent: "Pay rent",
    review: "Review",
    cardLabel: (title: string, body: string, time: string, isUnread: boolean) =>
      `${isUnread ? "Unread. " : ""}${title}. ${body} ${time}`,
    emptyTitle: "You're all caught up",
    emptyBody: "Gate and money alerts will show here.",
    errorTitle: "We couldn’t load your notifications",
    loadMoreFailed: "Couldn’t load more. Tap to try again.",
    loadingMore: "Loading more notifications",
    markAllFailed: "Couldn’t mark them as read. Try again.",
  },

  /** 57 · Notifications (NotificationSettings.dc.html) */
  settings: {
    title: "Notifications",
    loadingLabel: "Loading notification settings",
    errorTitle: "We couldn’t load your notification settings",
    gateEyebrow: "GATE",
    moneyEyebrow: "MONEY",
    sendMeEyebrow: "SEND ME",
    rows: {
      visitorMoves: {
        title: "Visitor arrives or leaves",
        detail: "Push",
      },
      walkIn: {
        title: "Someone without a pass",
        detail: "Push, then automatic call after 90 s",
      },
      staffCheckIn: {
        title: "Staff check-in",
        detail: "Cleaner, driver and other staff",
      },
      rentReminders: {
        title: "Rent reminders",
        detail: "30, 14, 7 and 1 days before",
      },
      receipts: {
        title: "Receipts",
        detail: "Every successful payment",
      },
      lowPower: {
        title: "Low power reminder",
        detail: "When last token is 4+ weeks old",
      },
    },
    whatsApp: "WhatsApp",
    sms: "SMS",
    smsDetail: "For gate requests if push fails",
    email: "Email",
    emailDetail: "Monthly statement only",
    emailMissing: "Add an email in Personal details",
    lockedLabel: "Always on",
    footnote:
      "Gate requests always reach you. You can't turn off security alerts.",
    saveFailed: "Couldn’t save that. Try again.",
  },

  /**
   * Push: the lock-screen request of 27 · Walk-in approval on lock screen
   * (Approval.dc.html), the channels and the Home banners (TEN-113, TEN-159).
   */
  push: {
    channels: {
      gateRequests: "Gate requests",
      gateActivity: "Gate activity",
      money: "Money",
      estate: "Estate notices",
      security: "Account security",
      support: "Support",
    },
    walkIn: {
      decline: "Decline",
      letIn: "Let in",
      title: (visitorName: string, gateName: string) =>
        `${visitorName} is at ${gateName}`,
      // Design: "No pass. Says he's the plumber for House 12."
      body: (purpose: string, unitLabel: string) =>
        unitLabel
          ? `No pass. Says: ${purpose} for ${unitLabel}.`
          : `No pass. Says: ${purpose}.`,
      purpose: {
        VISITOR: "visitor",
        DELIVERY: "delivery",
        ARTISAN: "artisan",
        DRIVER: "driver",
      },
      // The OS cannot count down in a notification drawn by the app's
      // script; the time of the call is written instead (TEN-159, iOS form).
      callLine: (time: string) =>
        `We'll call you at ${time}, then your household`,
      letInResult: (firstName: string) => `You let ${firstName} in`,
      declinedResult: (firstName: string) => `You declined ${firstName}`,
      resultDetail: (guardFirstName: string, gateName: string) =>
        `${guardFirstName} at ${gateName} has your answer`,
      resultDetailNoGuard: "The gate has your answer",
      alreadyAnswered: "Already answered",
      ended: "This request has ended.",
      sendFailed:
        "Couldn't send your answer. Open Gatepass or answer the call.",
    },
    /** The in-app banner of a push that arrives while the app is open. */
    bannerLabel: (title: string) => `${title}. Open`,
    dismissBanner: "Dismiss",
    /** Home banners while alerts cannot reach this phone. */
    permissionOff: "Notifications are off. The guard will have to call you.",
    gateChannelOff: "Gate request alerts are off on this phone.",
    turnOn: "Turn on",
  },
} as const;
