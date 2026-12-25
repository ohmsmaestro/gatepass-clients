/**
 * Copy for 119 · Invite a tenant (InviteTenant.dc.html), 120 · Tenant invited (TenantInvited.dc.html) and 121 · Tenant invites (TenantInvites.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const tenantInvitesCopy = {
  s119: {
    title: "Invite a tenant",
    unitLabel: "Unit",
    // Proposed.
    unitPlaceholder: "Choose a unit",
    /** "Flat 6 · Palm Estate" */
    unitValue: (unitName: string, propertyName: string) =>
      `${unitName} · ${propertyName}`,
    vacant: "Vacant",
    // Proposed: a vacant unit whose rent has not been set (116 not done).
    noTermsYet: "No rent set yet",
    // Proposed.
    unitSheetTitle: "Choose a unit",
    // Proposed.
    unitRequired: "Choose a unit",
    // Proposed.
    loadingUnits: "Loading units",
    noVacantUnits: "No vacant units to fill.",
    // Proposed: a caretaker cannot set terms, so nothing can be invited.
    noVacantUnitsWithTerms:
      "No vacant units with terms. Ask the landlord to set the rent first.",
    addUnit: "Add unit",
    // Proposed: a field the platform refused without its own words.
    fieldInvalid: "Check this and try again.",

    tenantSection: "Tenant",
    firstNameLabel: "First name",
    lastNameLabel: "Last name",
    phoneLabel: "Phone number",
    phoneHint:
      "The invite goes here by WhatsApp and SMS. They sign up with this number.",
    emailLabel: "Email (optional)",
    // Proposed validation messages.
    firstNameRequired: "Enter their first name",
    lastNameRequired: "Enter their last name",
    emailInvalid: "Enter a valid email address",

    tenancySection: "Tenancy",
    startDateLabel: "Start date",
    endDateLabel: "End date",
    endDateHint: "Set from the rent period",
    // Proposed.
    datePlaceholder: "Choose a date",
    // Proposed validation messages.
    startDateRequired: "Choose a start date",
    endDateRequired: "Choose an end date",
    endBeforeStart: "The end date must be after the start date",
    rentLabel: "Rent amount",
    // Proposed.
    rentRequired: "Enter a rent above zero",
    // Proposed.
    amountInvalid: "Enter an amount",
    frequencyLabel: "Rent is paid",
    paymentPlanLabel: "Payment plan",
    instalmentsOff: "Instalments are off for this unit",
    /** "₦900,000 on 1 Feb" */
    instalmentPart: (amount: string, dayAndMonth: string) =>
      `${amount} on ${dayAndMonth}`,
    twoPayments: (firstPart: string, secondPart: string) =>
      `Two payments: ${firstPart} and ${secondPart}. Reminders follow both dates automatically.`,
    // Proposed: three or four parts (the design shows two).
    severalPayments: (
      countWord: string,
      leadingParts: string,
      lastPart: string,
    ) =>
      `${countWord} payments: ${leadingParts} and ${lastPart}. Reminders follow each date automatically.`,
    countWords: { 3: "Three", 4: "Four" } as Record<number, string>,
    firstPaymentDueLabel: "First payment due",
    // Proposed validation messages.
    firstPaymentRequired: "Choose when the first payment is due",
    firstPaymentBeforeStart:
      "The first payment can’t be due before the start date",
    termsSetByLandlord: "Terms are set by the landlord.",
    // Proposed: `CARETAKER_TERMS_FIXED`.
    termsReset: "Terms are set by the landlord. We’ve put them back.",

    chargesSection: "Charges",
    depositLabel: "Caution deposit (optional)",
    serviceChargeLabel: "Service charge (optional)",
    serviceChargeSuffix: "/qtr",
    agencyLegalFeeLabel: "Agency / legal fee (optional)",

    documentsSection: "Documents",
    agreementLabel: "Tenancy agreement (optional)",
    agreementNote: "tenant signs in the app",
    addAgreement: "Add tenancy agreement",
    // Proposed.
    addAgreementDetail: "PDF · up to 10 MB",
    shareRulesTitle: "Share estate rules",
    /** The design adds the year ("…house rules, 2026"); the platform does not send it. */
    shareRulesDetail: (estateName: string) => `${estateName} house rules`,
    alreadyPaidTitle: "Tenant already paid this period",
    alreadyPaidDetail:
      "Record it now so reminders start from the next due date",

    previewEyebrow: "What they’ll get",
    previewLead: (landlordName: string) => `${landlordName} invited you to `,
    /** Bold part: "Flat 6, Palm Estate" */
    previewUnit: (unitName: string, propertyName: string) =>
      `${unitName}, ${propertyName}`,
    // Proposed: before a unit is chosen.
    previewUnitPending: "your new home",
    previewRent: (rent: string, startDate: string) =>
      ` on Gatepass. Rent ${rent} from ${startDate}. Review and accept: gatepass.ng/i/…`,
    // Proposed: before rent and start date are filled.
    previewNoTerms: " on Gatepass. Review and accept: gatepass.ng/i/…",
    expiryNote:
      "Invites expire after 7 days. You can resend or cancel from Invites.",
    send: "Send invite",

    unitOccupied: "This unit already has a tenant.",
    inviteAlreadyWaiting: "This unit already has an invite waiting.",
    seeInvites: "See invites",
  },

  s120: {
    heading: (firstName: string) => `Invite sent to ${firstName}`,
    /** The artboard says "He’ll… he… his"; neutral per TICKETS LND-165. */
    body: "They’ll get a WhatsApp and SMS link. Once they accept, their rent reminders run automatically.",
    unit: "Unit",
    /** "Flat 6, Palm Estate" */
    unitValue: (unitName: string, propertyName: string) =>
      `${unitName}, ${propertyName}`,
    inviteCode: "Invite code",
    expires: "Expires",
    seeInvites: "See invites",
    backToProperty: (propertyName: string) => `Back to ${propertyName}`,
    // Proposed: the unit is not grouped under a property.
    backToProperties: "Back to properties",
  },

  s121: {
    title: "Tenant invites",
    // Proposed.
    filterLabel: "Filter invites",
    filterAll: "All",
    /** "Flat 6, Palm Estate" */
    unitAndProperty: (unitName: string, propertyName: string) =>
      `${unitName}, ${propertyName}`,
    sentToday: "sent today",
    sentOn: (dayAndMonth: string) => `sent ${dayAndMonth}`,
    acceptedOn: (dayAndMonth: string) => `accepted ${dayAndMonth}`,
    /** "Flat 6, Palm Estate · sent today" */
    rowDetail: (place: string, event: string) => `${place} · ${event}`,
    resend: "Resend",
    cancel: "Cancel",
    resent: (expiryDay: string) => `Invite resent. Expires ${expiryDay}.`,
    // Proposed: `INVITE_NOT_RESENDABLE`.
    notResendable: "This invite can’t be resent any more.",
    // Proposed.
    cancelled: "Invite cancelled.",
    cancelTitle: "Cancel this invite?",
    cancelBody: (name: string, unitName: string) =>
      `${name} won’t be able to join ${unitName} with this link.`,
    cancelConfirm: "Cancel invite",
    cancelKeep: "Keep it",
    inviteTenant: "Invite a tenant",
    note: "We nudge invited tenants on day 2 and day 5. Expired invites can be resent with the same terms.",
    // Proposed.
    loading: "Loading invites",
    emptyTitle: "No invites yet",
    // Proposed.
    emptyBody: "Invite a tenant to a vacant unit and they join on Gatepass.",
    filteredEmpty: {
      WAITING: "No waiting invites.",
      EXPIRED: "No expired invites.",
    },
  },
} as const;
