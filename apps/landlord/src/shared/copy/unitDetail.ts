/**
 * Copy for 118 · Unit and tenant ledger (UnitDetail.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const unitDetailCopy = {
  s118: {
    more: "More",
    loading: "Loading unit",

    // Tenant card.
    tenantCard: "Tenant",
    callTenant: "Call tenant",
    whatsAppTenant: "WhatsApp tenant",
    since: (monthAndYear: string) => `since ${monthAndYear}`,
    // Proposed: the phone has no dialler or no WhatsApp.
    callFailed: "We couldn’t open the phone app.",
    whatsAppFailed: "We couldn’t open WhatsApp.",

    // Rent status hero.
    rentStatus: "Rent status",
    // Proposed: the hero label when the charge has no label of its own.
    rent: "Rent",
    wasDueNothingPaid: (dayAndMonth: string) =>
      `Was due ${dayAndMonth} · nothing paid yet`,
    // Proposed: late with part of the charge paid.
    wasDuePartPaid: (
      dayAndMonth: string,
      paidAmount: string,
      fullAmount: string,
    ) => `Was due ${dayAndMonth} · ${paidAmount} of ${fullAmount} paid`,
    partPaidOfAmount: (paidAmount: string, fullAmount: string) =>
      `${paidAmount} of ${fullAmount} paid`,
    dueOn: (dayAndMonth: string) => `Due ${dayAndMonth}`,
    paidUntil: (monthAndYear: string) => `Paid until ${monthAndYear}`,
    // Proposed: paid, with no paid-through date from the platform.
    nothingOwing: "Nothing owing",
    paymentProgress: (percent: number) => `${percent}% paid`,
    // Proposed: no reminder has gone out yet.
    automaticReminders: "Automatic reminders",
    autoRemindedToday: "Auto-reminded today",
    // Proposed: the artboard only draws "today".
    autoRemindedYesterday: "Auto-reminded yesterday",
    /** Proposed: "Auto-reminded on Mon", "Auto-reminded on 6 Jan 2027". */
    autoRemindedOn: (weekdayOrDate: string) =>
      `Auto-reminded on ${weekdayOrDate}`,
    nextReminder: (dayAndMonth: string, channels: string) =>
      `Next reminder ${dayAndMonth} · ${channels}`,
    // Proposed: no reminder is scheduled.
    noReminderScheduled: "No reminder scheduled",
    reminderChannel: {
      WHATSAPP: "WhatsApp",
      SMS: "SMS",
      APP: "app",
      EMAIL: "email",
    },
    recordCashPayment: "Record a cash payment",

    // Caretaker without "sees the ledger" (proposed): status without amounts.
    rentUpToDate: "Rent is up to date",
    rentOverdue: "Rent is overdue",

    // Vacant unit (TICKETS LND-162).
    vacant: "Vacant",
    inviteTenant: "Invite a tenant",
    // Proposed: a vacant unit with no rent or details yet.
    noTermsTitle: "Add this unit’s details",
    noTermsBody: "Set the rent and charges, then invite a tenant.",
    addDetails: "Add details",
    // Proposed: a caretaker sees a unit the landlord has not set up.
    noTermsCaretakerBody: "The landlord hasn’t set the rent for this unit yet.",

    // Invited, not joined yet (proposed).
    inviteWaitingTitle: (firstName: string) =>
      `Waiting for ${firstName} to join`,
    inviteWaitingTitleUnnamed: "Waiting for the tenant to join",
    inviteWaitingBody: "The tenancy starts when they accept the invite.",
    seeInvites: "See invites",

    // Manual reminder (TICKETS LND-162).
    sendReminderNow: "Send a reminder now",
    // Proposed sub-line of the menu row.
    sendReminderNowDetail: "WhatsApp and in-app, on top of the automatic ones",
    reminderSentTitle: "Sent on WhatsApp and in-app",
    reminderMessageOverdue: (
      firstName: string,
      amount: string,
      unitName: string,
      dayAndMonth: string,
    ) =>
      `Hello ${firstName}, a reminder that rent of ${amount} for ${unitName} was due on ${dayAndMonth}. You can pay in Gatepass by bank transfer or USSD. Thank you.`,
    // Proposed: the same message before the due date.
    reminderMessageUpcoming: (
      firstName: string,
      amount: string,
      unitName: string,
      dayAndMonth: string,
    ) =>
      `Hello ${firstName}, a reminder that rent of ${amount} for ${unitName} is due on ${dayAndMonth}. You can pay in Gatepass by bank transfer or USSD. Thank you.`,
    reminderSentToast: "Reminder sent",
    remindersPaused: "Reminders are paused for this tenant.",

    // Open dispute (TICKETS LND-162).
    disputeOpen: (daysLeft: number) =>
      `Payment dispute open · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`,
    // Proposed: the days left are not known.
    disputeOpenNoDays: "Payment dispute open",
    // Proposed sub-lines of the banner.
    disputeOpenDetail: "Answer it before the time runs out",
    disputeOpenDetailReadOnly: "The landlord has been asked to answer",
    disputeOpenDetailWithSupport: "Gatepass support is reviewing both sides",

    // Payment history.
    paymentHistory: "Payment history",
    fullLedger: "Full ledger",
    noPayments: "No payments yet.",
    paymentDue: (date: string) => `Due ${date}`,
    paymentLine: (date: string, method: string) => `${date} · ${method}`,
    method: {
      BANK_TRANSFER: "bank transfer",
      USSD: "USSD",
      // Proposed: methods the artboard does not show.
      WALLET: "wallet",
      CASH: "cash",
      TRANSFER: "transfer",
      CHEQUE: "cheque",
    },
    recordedByYou: "recorded by you",
    statusOwing: "Owing",
    // Proposed: a charge whose due date has not come yet.
    statusNotYetDue: "Not due yet",
    statusPartPaid: "Part-paid",
    statusSuccessful: "Successful",
    statusCashConfirmed: "Cash · confirmed",
    // Proposed.
    statusCancelled: "Cancelled",

    // Tenancy card.
    tenancy: "Tenancy",
    tenancyRent: "Rent",
    currentPeriod: "Current period",
    period: (startDate: string, endDate: string) => `${startDate} – ${endDate}`,
    depositHeld: "Deposit held",
    gateAccess: "Gate access",
    gateAccessEndsWithTenancy: "Ends with tenancy",
    upcomingTerms: (date: string, rent: string) => `From ${date}: ${rent}`,

    // Actions card.
    proposeNewTerms: "Propose new terms",
    proposeNewTermsDetail: (year: string, firstName: string) =>
      `Renewal for ${year} · ${firstName} must accept`,
    endTenancy: "End tenancy",
    endTenancyDetail: "Move-out, deposit refund, gate access",

    // Artboard: "private to him".
    footnote: (firstName: string) =>
      `You see payments and terms only. ${firstName}’s visitor log is private to them.`,

    // More menu (TICKETS LND-162).
    editUnitDetails: "Edit unit details",
    // Proposed sub-line.
    editUnitDetailsDetail: "Name, rent defaults, meters, photos",
    tenancyHistory: "Tenancy history",
    // Proposed sub-line.
    tenancyHistoryDetail: "Periods and proposals with their outcomes",
    // Proposed.
    // Proposed: the caretaker who did what a history line says.
    historyBy: (name: string) => `by ${name}`,
    noTenancyHistory: "Nothing has happened on this tenancy yet.",

    // Open proposal (TICKETS LND-169).
    proposalWaiting: (date: string) => `New terms sent · reply by ${date}`,
    proposalCountered: (firstName: string) =>
      `${firstName} suggested different terms`,
    // Proposed sub-lines of the two banners.
    proposalWaitingDetail: (firstName: string) =>
      `Waiting for ${firstName} to answer`,
    proposalCounteredDetail: (date: string) => `Answer by ${date}`,
    proposedTerms: "Proposed terms",
    // Proposed: the terms in force, beside a first proposal or when this
    // phone has not seen the proposal that was answered.
    columnCurrent: "Now",
    columnYouProposed: "You proposed",
    columnTenantSuggests: (firstName: string) => `${firstName} suggests`,
    // Proposed: the tenant's counter-proposal the landlord answered.
    columnTenantSuggested: (firstName: string) => `${firstName} suggested`,
    termRent: "Rent",
    termFrequency: "Paid",
    termPeriod: "Period",
    termServiceCharge: "Service charge",
    termDeposit: "Deposit",
    yourNote: "Your note",
    tenantNote: (firstName: string) => `${firstName}’s note`,
    replyBy: (date: string) => `Reply by ${date}`,
    withdraw: "Withdraw",
    withdrawTermsTitle: "Withdraw these terms?",
    // Proposed.
    withdrawTermsBody: "Nothing changes on the tenancy.",
    acceptTerms: (firstName: string) => `Accept ${firstName}’s terms`,
    decline: "Decline",
    suggestAgain: "Suggest again",
    // Proposed toasts.
    termsWithdrawn: "Terms withdrawn",
    termsAccepted: "New terms accepted",
    termsDeclined: "Terms declined",

    // Tenancy ending (TICKETS LND-172).
    movingOut: (date: string) => `Moving out ${date}`,
    // Proposed: ending, seen by a role that cannot open the tenancy.
    tenancyEnding: "Tenancy ending",
    deductionsWaiting: (firstName: string) =>
      `Waiting for ${firstName} to agree to deductions`,
    deductionsAgreed: (refund: string) =>
      `Deductions agreed · ${refund} refund`,
    deductionsDisputed: "Deductions disputed · with support",
    // Proposed: no deductions were made.
    refundAfterMoveOut: (refund: string) => `${refund} refund after move-out`,
    refundPaid: "Refund paid",
    /** "Refund paid 7 Jan 2027" (TICKETS LND-172). */
    refundPaidOn: (date: string) => `Refund paid ${date}`,
    /** SYSTEM_DESIGN 5.1: the deductions are settled, the money is not out yet. */
    refundPending: "Refund pending",
    changeDeductionsHint:
      "To change the deductions, withdraw and end the tenancy again.",
    // Revising the deductions of an ending tenancy (not designed).
    editDeductions: "Edit deductions",
    editDeductionsTitle: "Edit deductions",
    // Proposed.
    editDeductionsIntro: (firstName: string) =>
      `${firstName} is told about the change and has to agree again.`,
    editDeductionsNote: (firstName: string) =>
      `Note to ${firstName} (optional)`,
    saveDeductions: "Save deductions",
    // Proposed toast.
    deductionsUpdated: "Deductions updated",
    keepTenancyTitle: "Keep this tenancy going?",
    // Proposed.
    keepTenancyBody: (firstName: string) =>
      `${firstName} stays, and rent reminders start again.`,
    keepTenancy: "Keep tenancy",
    // Proposed toast.
    endingWithdrawn: "The tenancy continues",
    // Proposed: the fallback when the tenant's name is not known.
    theTenant: "The tenant",
  },
} as const;
