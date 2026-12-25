/**
 * Copy for 136 · Notifications (LandlordNotifications.dc.html) and 143 · Landlord notifications (LandlordNotifSettings.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const notificationsCopy = {
  /** 136 · Notifications (LandlordNotifications.dc.html) */
  s136: {
    title: "Notifications",
    settings: "Settings",
    today: "Today",
    earlier: "Earlier",
    empty: "You’re all caught up.",
    loading: "Loading notifications",
    // Proposed: read after the title by screen readers on an unread card.
    unread: "Unread",
    // Proposed: the next page failed to load.
    loadMoreFailed: "Couldn’t load more.",
    // Proposed: screen-reader name of the spinner under the list.
    loadingMore: "Loading more notifications",
  },

  /** 143 · Landlord notifications (LandlordNotifSettings.dc.html) */
  s143: {
    title: "Notifications",
    loading: "Loading notification settings",
    moneySection: "Money",
    tenantsSection: "Tenants",
    remindersSection: "Automatic reminders",
    channelsSection: "Send me",
    events: {
      rentReceived: {
        title: "Rent received",
        detail: "Every payment, the moment it lands",
      },
      payoutSent: {
        title: "Payout sent to your bank",
        detail: "When each settlement leaves",
      },
      disputes: {
        title: "Disputes",
        detail: "A tenant reports a payment problem",
      },
      rentLate: {
        title: "Rent 14 days late",
        detail: "After automatic reminders haven’t worked",
      },
      invites: { title: "Invites accepted or expired", detail: undefined },
      terms: { title: "Terms accepted or questioned", detail: undefined },
      tenancyEnding: {
        title: "Tenancy ending in 90 days",
        detail: "Time to propose new terms",
      },
      weeklySummary: {
        title: "Weekly reminder summary",
        detail: "Who was reminded and who paid · Mondays 8 am",
      },
      reminderCopy: {
        title: "Copy me on every reminder",
        detail: "Usually too many for most landlords",
      },
    },
    channels: {
      whatsapp: "WhatsApp",
      sms: "SMS",
      smsDetail: "Only for payments and disputes",
      email: "Email",
      emailDetail: "Monthly statement",
      emailMissing: "Add an email in Profile",
    },
    saveFailed: "Couldn’t save. Try again.",
    // Proposed: the platform refused a change to an alert it keeps on.
    preferenceLocked: "This alert is always on.",
    // Proposed: read by screen readers on a row with a lock instead of a switch.
    lockedRow: "Always on",
    permissionOff: "Notifications are off for Gatepass on this phone.",
    openSettings: "Open settings",
  },
};
