/**
 * Copy for 126 · Automatic reminders (AutoReminders.dc.html) and 127 · Schedule saved (RemindersSaved.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const remindersCopy = {
  /** 126 · Automatic reminders (AutoReminders.dc.html) */
  s126: {
    title: "Rent reminders",
    // Proposed: names the hero card for screen readers (the document title).
    heroLabel: "Automatic reminders",
    automaticForAll: (tenantCount: number) =>
      tenantCount === 1
        ? // Proposed: one tenant.
          "Automatic for your tenant"
        : `Automatic for all ${tenantCount} tenants`,
    // Proposed: the tenant count is not known.
    automaticForAllTenants: "Automatic for all your tenants",
    neverChase: "You never have to chase rent",
    sentIn: (monthName: string) => `Sent in ${monthName}`,
    paidAfter: "Paid after",
    next: "Next",
    /** A tile with no value (SYSTEM_DESIGN gap G-11). */
    noValue: "–",
    today: "Today",
    percent: (percent: number) => `${percent}%`,

    beforeDue: "Before rent is due",
    daysBefore: (dayCount: number) =>
      dayCount === 1 ? "1 day before" : `${dayCount} days before`,
    onDueDate: "On the due date",

    ifLate: "If rent is late",
    remindEvery: (dayCount: number) =>
      `Remind every ${dayCount} days until paid`,
    remindEveryDetail: "Stops the moment a payment lands",
    tellMeAfter: (dayCount: number) => `Tell me after ${dayCount} days overdue`,
    tellMeAfterDetail: "You get a summary to decide next steps",

    sendBy: "Send by",
    channel: {
      WHATSAPP: "WhatsApp",
      SMS: "SMS",
      APP: "App notification",
      EMAIL: "Email",
    },
    smsDetail: "For tenants without data",
    emailDetail: "Only if the tenant added one",

    tone: "Tone",
    toneOption: { FRIENDLY: "Friendly", FIRM: "Firm" },
    preview: "Preview · 7 days before",
    /**
     * The two artboard messages with the sample values replaced by
     * placeholders; used only when the platform sends no templates.
     */
    fallbackTemplate: {
      FRIENDLY:
        "Hi {firstName}, a friendly reminder that rent of {amount} for {unit}, {property} is due on {dueDate}. Pay in the Gatepass app or by transfer to your dedicated account. Thank you!",
      FIRM: "Hello {firstName}. Rent of {amount} for {unit}, {property} is due on {dueDate}. Please pay on time in the Gatepass app to avoid late notices.",
    },
    // Proposed: how a template placeholder reads in the preview bubble.
    placeholder: {
      firstName: "[first name]",
      amount: "[amount]",
      unit: "[unit]",
      property: "[property]",
      dueDate: "[due date]",
    } as Record<string, string | undefined>,
    // Proposed: a placeholder this version does not know.
    unknownPlaceholder: (placeholderName: string) => `[${placeholderName}]`,

    recentlySent: "Recently sent for you",
    automatic: "Automatic",
    logEmpty: "No reminders sent yet.",
    /** `ReminderLog.trigger` (SYSTEM_DESIGN section 5.1). */
    trigger: {
      rentInDays: (dayCount: number) =>
        dayCount === 1 ? "Rent in 1 day" : `Rent in ${dayCount} days`,
      dueToday: "Rent due today",
      overdueDay: (dayNumber: number) => `Overdue day ${dayNumber}`,
      manual: "Sent by you",
      // Proposed: `WEEKLY+n` is in the contract but not in the label table.
      weekly: "Weekly reminder",
      // Proposed: a trigger this version does not know.
      other: "Reminder",
    },
    /** The channel as the log writes it: "Push" for the app. */
    logChannel: {
      WHATSAPP: "WhatsApp",
      SMS: "SMS",
      APP: "Push",
      EMAIL: "Email",
    },
    logStatus: {
      QUEUED: "Sent",
      SENT: "Sent",
      DELIVERED: "Delivered",
      READ: "Read",
      FAILED: "Not delivered",
    },
    sentToday: (time: string) => `today ${time}`,
    logDetail: (trigger: string, channel: string, sentTime: string) =>
      `${trigger} · ${channel} · ${sentTime}`,

    note: "Reminders pause automatically for tenants who paid ahead, have an open dispute or are moving out.",
    save: "Save schedule",
    chooseChannel: "Choose at least one way to send reminders.",
    // Proposed: read by screen readers while the screen loads.
    loading: "Loading reminders",
  },

  /** 127 · Schedule saved (RemindersSaved.dc.html) */
  s127: {
    heading: "Reminders are on autopilot",
    body: (summaryAfterDays: number) =>
      `Every tenant gets reminded on this schedule. You’ll only hear from us when someone pays or is ${summaryAfterDays} days late.`,
    // Proposed: "Tell me after 14 days overdue" was switched off.
    bodyWithoutSummary:
      "Every tenant gets reminded on this schedule. You’ll only hear from us when someone pays.",
    beforeDue: "Before due",
    /** "30, 14, 7, 1 days and on the day". */
    beforeDueDays: (dayCounts: readonly number[], isOnDueDate: boolean) => {
      const unit =
        dayCounts.length === 1 && dayCounts[0] === 1 ? "day" : "days";
      const days = `${dayCounts.join(", ")} ${unit}`;
      return isOnDueDate ? `${days} and on the day` : days;
    },
    // Proposed: only "On the due date" is on.
    beforeDueOnTheDayOnly: "On the day",
    // Proposed: every "before due" switch is off.
    beforeDueNone: "No reminders before due",
    whenLate: "When late",
    whenLateEvery: (dayCount: number) => `Every ${dayCount} days until paid`,
    whenLateNone: "No late reminders",
    channels: "Channels",
    /** As the summary writes them: "WhatsApp, SMS, app". */
    channel: {
      WHATSAPP: "WhatsApp",
      SMS: "SMS",
      APP: "app",
      // Proposed: email is off in the artboard.
      EMAIL: "email",
    },
    channelSeparator: ", ",
    done: "Done",
  },
};
