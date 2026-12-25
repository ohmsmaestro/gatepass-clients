/**
 * 31 · Tenancy card, the agreement viewer, 32 · New terms proposed, 33 · Terms accepted. Design copy is verbatim; strings for states the design does not
 * draw come from docs/01-tenant-app/TICKETS.md and PRD.md. Where the
 * design names the sample landlord ("Mr Okafor") the landlord's own name
 * is used.
 */
export const tenancyCopy = {
  /** 31 · Tenancy card (Tenancy.dc.html) */
  card: {
    title: "Tenancy",
    subtitle: (unitLabel: string, estateName: string, unitType: string) =>
      [[unitLabel, estateName].filter(Boolean).join(", "), unitType]
        .filter(Boolean)
        .join(" · "),
    agreementStatus: {
      CO_SIGNED: "Co-signed",
      NONE: "Confirmed",
      AWAITING_TENANT: "Awaiting your signature",
    },
    proposalTitleFallback: "New terms proposed",
    proposalReplyBy: (date: string) => `reply by ${date}`,
    review: "Review",
    reviewLabel: (title: string) => `${title}. Review`,
    endingBanner: (date: string) => `Tenancy ends on ${date}`,
    sectionsLabel: "Tenancy sections",
    details: "Details",
    changeHistory: "Change history",
    rentCardLabel: "Rent",
    rentLabel: {
      YEARLY: "Yearly rent",
      QUARTERLY: "Quarterly rent",
      MONTHLY: "Monthly rent",
    },
    nextDue: (date: string) => `Next due ${date}`,
    started: (date: string) => `Started ${date}`,
    daysOfPeriod: (daysElapsed: number, daysTotal: number) =>
      `${daysElapsed} of ${daysTotal} days`,
    landlord: "Landlord",
    landlordVerified: "Landlord · verified",
    landlordVerifiedBy: {
      BVN: "Landlord · BVN verified",
      NIN: "Landlord · NIN verified",
    },
    messageLandlord: "Message landlord",
    whatsAppLandlord: (landlordName: string) => `WhatsApp ${landlordName}`,
    callLandlord: (landlordName: string) => `Call ${landlordName}`,
    chatWithSupport: "Chat with Gatepass support",
    whatsAppGreeting: (landlordFirstName: string, unitLabel: string) =>
      `Hello ${landlordFirstName}, this is your tenant at ${unitLabel}.`,
    contactFailed: "Couldn’t open that on this phone.",
    tenancyPeriod: "Tenancy period",
    periodRange: (start: string, end: string) => `${start} – ${end}`,
    cautionDeposit: "Caution deposit",
    depositHeld: (amount: string) => `${amount} · held`,
    serviceCharge: "Service charge",
    perQuarter: (amount: string) => `${amount} per quarter`,
    noticePeriod: "Notice period",
    months: (monthCount: number) =>
      monthCount === 1 ? "1 month" : `${monthCount} months`,
    paysTo: "Pays to",
    payee: (bankName: string, lastFour: string, accountName: string) =>
      `${bankName} •••• ${lastFour} · ${accountName}`,
    payeeNotSet: "Not set up yet",
    agreement: "Agreement",
    rentLedger: "Rent ledger",
    signAgreement: "Sign agreement",
    signAgreementNote:
      "Your landlord has added the agreement. Read it, then sign.",
    signed: "Agreement signed",
    historyLabel: "Change history",
    historyEmptyTitle: "No changes yet",
    historyEmptyBody: "Every change to your terms will show here.",
    historyChip: {
      ACCEPTED: "Accepted by both",
      VERIFIED: "Verified",
      CO_SIGNED: "Co-signed",
      COUNTERED: "Countered",
      DECLINED: "Declined",
      EXPIRED: "Expired",
    },
    loadingLabel: "Loading your tenancy",
    errorTitle: "We couldn’t load your tenancy",
    ownerOnlyTitle: (unitLabel: string) =>
      unitLabel
        ? `Only the tenant can see the tenancy for ${unitLabel}.`
        : "Only the tenant can see the tenancy.",
    needsInternet: "Needs internet",
  },

  /** Not designed: agreement viewer opened by "Agreement" on 31. */
  agreement: {
    title: "Agreement",
    opening: "Opening the agreement",
    body: "The agreement opens in a secure browser window. Close it to come back here.",
    openAgain: "Open agreement",
    failed: "Couldn’t open the agreement. Try again.",
    offline: "Connect to read this.",
  },

  /** 32 · New terms proposed (TermsChange.dc.html) */
  termsChange: {
    title: "New terms",
    inviteTitle: "Suggest a change",
    proposedChanges: (landlordName: string) =>
      `${landlordName} proposed changes`,
    youProposedChanges: "You suggested changes",
    replyBy: (date: string) => `reply by ${date}`,
    inviteTermsLine: (landlordName: string) =>
      `Terms from ${landlordName}`,
    tableLabel: "Terms, now and proposed",
    termColumn: "TERM",
    nowColumn: "NOW",
    proposedColumn: "PROPOSED",
    inviteColumn: "TERMS",
    rent: "Rent",
    period: "Period",
    deposit: "Deposit",
    service: "Service",
    dueDate: "Due date",
    rentPerYear: (amount: string) => `${amount}/yr`,
    rentPerQuarter: (amount: string) => `${amount}/qtr`,
    rentPerMonth: (amount: string) => `${amount}/mo`,
    servicePerQuarter: (amount: string) => `${amount}/qtr`,
    changedFrom: (termName: string, nowValue: string, proposedValue: string) =>
      `${termName}: now ${nowValue}, proposed ${proposedValue}`,
    unchanged: (termName: string, value: string) =>
      `${termName}: ${value}, unchanged`,
    noteFrom: (landlordName: string) => `Note from ${landlordName}:`,
    counterHeading: "Suggest different terms",
    counterRentLabel: "Rent you propose (₦/yr)",
    counterRentLabelByFrequency: {
      YEARLY: "Rent you propose (₦/yr)",
      QUARTERLY: "Rent you propose (₦/qtr)",
      MONTHLY: "Rent you propose (₦/mo)",
    },
    counterMessageLabel: "Message",
    sendCounterOffer: "Send counter-offer",
    sendSuggestion: "Send suggestion",
    rentRequired: "Enter the rent you propose.",
    rentSameAsProposal: "Enter a rent that’s different from the proposal.",
    rentSameAsInvite: "Enter a rent that’s different from the invite.",
    footnote:
      "Both versions stay in your tenancy history. Nothing changes unless you both accept.",
    negotiate: "Negotiate",
    accept: "Accept",
    expired: "This proposal has expired. Your current terms continue.",
    notOpen: {
      COUNTERED: "You sent a counter-offer. Waiting for your landlord.",
      ACCEPTED: "These terms were accepted.",
      DECLINED: "This proposal was declined. Your current terms continue.",
      WITHDRAWN: "Your landlord withdrew this proposal. Your current terms continue.",
    },
    loadingLabel: "Loading the proposed terms",
    errorTitle: "We couldn’t load the proposed terms",
    notFound: "This proposal is no longer available.",
    needsInternet: "Needs internet",
  },

  /** 33 · Terms accepted (TermsAccepted.dc.html) */
  termsAccepted: {
    heading: "New terms accepted",
    body: (rent: string, year: string, landlordName: string) =>
      `Your tenancy card now shows ${rent} for ${year}. ${landlordName} has been told, and the old terms are kept in history.`,
    bodyFallback:
      "Your tenancy card now shows the new terms. Your landlord has been told, and the old terms are kept in history.",
    rentFrom: (date: string) => `Rent from ${date}`,
    rentFromFallback: "Rent",
    rentPerYear: (amount: string) => `${amount} / year`,
    rentPerQuarter: (amount: string) => `${amount} / quarter`,
    rentPerMonth: (amount: string) => `${amount} / month`,
    signedBy: "Signed by",
    signedByValue: (landlordName: string) => `You and ${landlordName}`,
    signedByFallback: "You and your landlord",
    viewTenancy: "View tenancy",
    payRentNow: (year: string) => `Pay ${year} rent now`,
    payRentNowFallback: "Pay rent now",
    counterHeading: "Counter-offer sent",
    counterBody: (landlordName: string, rent: string, period: string) =>
      `${landlordName} has your suggestion of ${rent} ${period}. Nothing changes unless you both accept.`,
    counterBodyFallback:
      "Your landlord has your suggestion. Nothing changes unless you both accept.",
    aYear: "a year",
    aQuarter: "a quarter",
    aMonth: "a month",
    youSuggested: "You suggested",
    status: "Status",
    waitingForLandlord: "Waiting for landlord",
  },
} as const;
