/**
 * Copy for 122 · Propose new terms (ProposeTerms.dc.html), 123 · Terms sent (TermsSent.dc.html), 124 · End tenancy (EndTenancy.dc.html) and 125 · Tenancy ending (TenancyEnded.dc.html).
 * Spread into `copy` by `en.ts`; the rules of that file apply.
 */
export const tenancyChangesCopy = {
  /** 122 · Propose new terms (ProposeTerms.dc.html). */
  s122: {
    title: "Propose new terms",
    intro:
      "Your tenant can accept, or suggest something else. Both versions stay in the tenancy history.",
    tenant: "Tenant",
    tenantAndUnit: (tenantName: string, unitName: string) =>
      `${tenantName} · ${unitName}`,
    currentRent: "Current rent",
    currentPeriod: "Current period",
    period: (startDate: string, endDate: string) => `${startDate} – ${endDate}`,
    newTerms: "New terms",
    newRent: "New rent",
    changeOnCurrentRent: (signedPercent: string) =>
      `${signedPercent} on the current rent`,
    sameAsCurrentRent: "Same as the current rent",
    rentIsPaid: "Rent is paid",
    starts: "Starts",
    ends: "Ends",
    serviceCharge: "Service charge (optional)",
    serviceChargeSuffix: "/qtr",
    cautionDeposit: "Caution deposit (optional)",
    note: "Note to your tenant (optional)",
    replyBy: "Reply by",
    replyByHint:
      "If there’s no reply, we remind the tenant automatically. Nothing changes without their yes.",
    send: (firstName: string) => `Send to ${firstName}`,
    // Proposed: the tenant's name is not known (reduced answer).
    sendWithoutName: "Send to your tenant",
    alreadyOpen: (firstName: string) =>
      `You already have terms waiting for ${firstName}.`,
    view: "View",
    // Proposed: validation messages; the design draws no error states.
    rentRequired: "Enter the new rent.",
    startRequired: "Choose when the new terms start.",
    endRequired: "Choose when the new terms end.",
    endAfterStart: "The end date must be after the start date.",
    replyByRequired: "Choose a date to reply by.",
    replyByInPast: "The reply date can’t be in the past.",
    replyByBeforeStart: "The reply date must be before the start date.",
    // Proposed: a field the platform refused without its own words.
    fieldRefused: "Check this and try again.",
    // Proposed: the tenancy is ending or over, terms can no longer change.
    notActive: "This tenancy can’t take new terms any more.",
    // Proposed: screen-reader name of the loading skeleton.
    loading: "Loading the tenancy",
  },

  /** 123 · Terms sent (TermsSent.dc.html). */
  s123: {
    heading: (firstName: string) => `New terms sent to ${firstName}`,
    // Artboard: "he accepts … he accepts"; neutral per TICKETS LND-168.
    body: (startYear: string) =>
      `You’ll be notified when they accept or reply. Rent reminders for ${startYear} use the new amount once they accept.`,
    newRent: "New rent",
    from: "From",
    replyBy: "Reply by",
    backToUnit: (unitName: string) => `Back to ${unitName}`,
  },

  /** 124 · End tenancy (EndTenancy.dc.html). */
  s124: {
    title: "End tenancy",
    tenant: "Tenant",
    tenantAndUnit: (tenantName: string, unitName: string) =>
      `${tenantName} · ${unitName}`,
    tenancyEnds: "Tenancy ends",
    noticePeriod: "Notice period",
    noticePeriodMonths: (monthCount: number) =>
      monthCount === 1 ? "1 month" : `${monthCount} months`,
    reason: "Reason",
    reasons: {
      PERIOD_ENDED: "Tenancy period ended",
      TENANT_MOVING_OUT: "Tenant is moving out",
      BREACH_NOTICE: "Notice served for breach",
      OTHER: "Other",
    },
    noticeServed: "Notice served",
    moveOutDate: "Move-out date",
    soonerThanNotice: (monthCount: number) =>
      `This is sooner than the ${monthCount}-month notice period.`,
    noticeLetter: "Notice letter (optional)",
    addNoticeLetter: "Add notice letter",
    // Proposed: sub-line of the empty notice-letter slot.
    addNoticeLetterDetail: "PDF · up to 10 MB",
    servedOn: (date: string) => `served ${date}`,
    cautionDeposit: "Caution deposit",
    cautionDepositNote:
      "Your tenant sees every deduction and has to agree before the refund goes out.",
    depositHeld: "Deposit held",
    noDepositHeld: "No deposit held",
    addDeduction: "+ Add deduction",
    // Proposed: screen-reader name of a deduction's bin.
    removeDeduction: (label: string) => `Remove ${label}`,
    // Proposed: screen-reader hint of a deduction row.
    editDeductionHint: "Edits this deduction",
    refundToTenant: "Refund to tenant",
    deductionsExceedDeposit:
      // Proposed: the platform refused the deductions.
      "The deductions come to more than the deposit held.",
    moveOutPhotos: "Move-out photos (optional)",
    addPhotos: "Add photos of the unit",
    addPhotosDetail: "Backs up your deductions if the tenant disagrees",
    stopGateAccess: "Stop gate access on move-out day",
    stopGateAccessDetail: (firstName: string) =>
      `${firstName}’s passes and household access end at midnight`,
    markVacant: (unitName: string) => `Mark ${unitName} vacant after`,
    markVacantDetail: "So you can invite the next tenant",
    endTenancy: "End tenancy",
    /** Not designed: the confirmation of TICKETS LND-170. */
    confirmTitle: (firstName: string, moveOutDate: string) =>
      `End ${firstName}’s tenancy on ${moveOutDate}?`,
    confirmBody: (firstName: string) => `${firstName} will be told now.`,
    /** Not designed: the add-deduction sheet of TICKETS LND-171. */
    deductionSheetTitle: "Add deduction",
    deductionWhatFor: "What for",
    deductionAmount: "Amount",
    deductionAdd: "Add",
    // Proposed: the same sheet opened from a deduction row.
    deductionEditSheetTitle: "Edit deduction",
    deductionSave: "Save",
    deductionRemove: "Remove deduction",
    // Proposed: validation messages; the design draws no error states.
    deductionLabelRequired: "Say what the deduction is for.",
    deductionAmountRequired: "Enter an amount above zero.",
    deductionAboveRefund: (remainingRefund: string) =>
      `This is more than the ${remainingRefund} left to refund.`,
    noticeServedRequired: "Choose when notice was served.",
    moveOutRequired: "Choose the move-out date.",
    moveOutInPast: "The move-out date can’t be in the past.",
    fieldRefused: "Check this and try again.",
    failedFile: "Retry or remove the file that failed.",
    // Proposed: the tenancy is already ending or over.
    notEndable: "This tenancy is already ending or has ended.",
    // Proposed: screen-reader name of the loading skeleton.
    loading: "Loading the tenancy",
    // Proposed: stands in for the first name when the tenant has none on record.
    tenantFallback: "Your tenant",
  },

  /** 125 · Tenancy ending (TenancyEnded.dc.html). */
  s125: {
    heading: (dayAndMonth: string) => `Tenancy set to end on ${dayAndMonth}`,
    // Artboard: "Once he agrees"; neutral per TICKETS LND-172.
    bodyWithDeductions: (firstName: string, refund: string) =>
      `${firstName} has been told. Once they agree to the deductions, ${refund} is refunded from your payout account.`,
    bodyWithoutDeductions: (firstName: string, refund: string) =>
      `${firstName} has been told. ${refund} is refunded from your payout account after move-out.`,
    // Proposed: no deposit is held, so nothing is refunded.
    bodyWithoutDeposit: (firstName: string) => `${firstName} has been told.`,
    moveOut: "Move-out",
    depositRefund: "Deposit refund",
    gateAccess: "Gate access",
    gateAccessEnds: (dayAndMonth: string) => `Ends ${dayAndMonth}, midnight`,
    gateAccessUnchanged: "Unchanged",
    backToProperty: (propertyName: string) => `Back to ${propertyName}`,
    // Proposed: the unit belongs to no property yet.
    backToProperties: "Back to properties",
  },
} as const;
