/**
 * 17 · Passes (Passes.dc.html) to 23 · Pass revoked (PassRevoked.dc.html)
 * and the "When" sheet. Design copy is verbatim; strings for states the
 * design does not draw come from docs/01-tenant-app/TICKETS.md (TEN-144 to
 * TEN-151) and PRD section 6, and are marked "Not designed".
 */
function people(partySize: number): string {
  return partySize === 1 ? "1 person" : `${partySize} people`;
}

export const passesCopy = {
  type: {
    GUEST: "Guest",
    DELIVERY: "Delivery",
    STAFF: "Staff",
    EVENT: "Event",
  },
  /** Eyebrow and header title of a pass: "Guest pass". */
  typePass: {
    GUEST: "Guest pass",
    DELIVERY: "Delivery pass",
    STAFF: "Staff pass",
    EVENT: "Event pass",
  },
  // Not designed: a delivery pass made without a rider or company name.
  unnamedDelivery: "Delivery",
  unnamedGuest: "Guest",
  people,
  gateCodeLabel: "Gate code",
  noCode: "—",
  qrLabel: "QR code",

  status: {
    inside: "Inside",
    onSite: "On site",
    expected: "Expected",
    recurring: "Recurring",
    active: "Active",
    paused: "Paused",
    used: "Used",
    expired: "Expired",
    revoked: "Revoked",
    ended: "Ended",
    checkedIn: "Checked in",
    waiting: "Waiting",
    // Proposed copy (wording of TEN-219; not designed): an open pass while
    // the estate has paused access.
    pausedByEstate: "Paused by estate",
  },

  entries: {
    single: "Single entry",
    multiple: "Multiple entries",
    recurring: "Recurring",
    sharedCode: "One shared code",
    singleLower: "single entry",
    multipleLower: "multiple entries",
  },

  /** 17 · Passes (Passes.dc.html) */
  list: {
    title: "Passes",
    subtitle: (unitLabel: string, estateName: string) =>
      `${unitLabel} · ${estateName}`,
    visitLog: "Visit log",
    summaryLabel: "Today at the gate",
    activeLabel: "Active",
    activeDetail: "Guests and staff",
    insideLabel: "Inside now",
    // Not designed: nobody is inside.
    insideNobody: "No one",
    nextArrivalLabel: "Next arrival",
    // Not designed: nothing is scheduled.
    nextArrivalNone: "—",
    nextArrivalNoneDetail: "Nothing scheduled",
    tabsLabel: "Pass status",
    tabActive: "Active",
    tabUpcoming: "Upcoming",
    tabPast: "Past",
    listLabel: (tabLabel: string) => `${tabLabel} passes`,
    staffCardTitle: "Set up a recurring staff pass",
    staffCardBody: "For a cleaner, driver or nanny who comes on set days",
    note: "Passes end on their own when your tenancy ends. Household members can create passes too.",
    newPass: "New pass",
    loadingLabel: "Loading passes",
    // Not designed (TEN-144).
    tabEmpty: "Nothing here yet",
    retryRow: "Couldn't load. Tap to retry",
    loadMoreFailed: "Couldn't load more. Tap to retry",
    lastUpdated: (savedAt: string) => `Last updated ${savedAt}`,
    refreshFailed: "We couldn't refresh this.",
    errorTitle: "We couldn't load your passes",
    // Not designed (TEN-203): a household member without "Passes".
    noPermissionTitle: (unitLabel: string) =>
      `You can't make passes for ${unitLabel}`,
    noPermissionBody: (ownerFirstName: string | undefined) =>
      ownerFirstName
        ? `Ask ${ownerFirstName} to turn on passes for you.`
        : "Ask the tenant to turn on passes for you.",
    meta: {
      today: (timeRange: string) => `today ${timeRange}`,
      until: (time: string) => `until ${time}`,
      eventLimit: (guestLimit: number) => `${guestLimit} max`,
    },
    rowLabel: (name: string, meta: string, status: string) =>
      `${name}, ${meta}, ${status}`,
  },

  /** 18 · Passes (empty) (PassesEmpty.dc.html) */
  empty: {
    illustrationCode: "••• •••",
    heading: "No passes yet",
    body: "Expecting someone? Make a pass and share it on WhatsApp. It takes about 10 seconds.",
    makePass: "Make a pass",
    staffLink: "Set up a pass for your cleaner or driver",
  },

  /** 19 · New pass (NewPass.dc.html) */
  newPass: {
    title: "New pass",
    // Not designed (G-04): edit mode.
    editTitle: "Edit pass",
    close: "Close",
    closeScrim: "Close and go back",
    typeLabel: "Pass type",
    nameLabel: {
      GUEST: "Guest's name",
      DELIVERY: "Rider or company (optional)",
      STAFF: "Staff name",
      EVENT: "Event name",
    },
    pickFromContacts: "Pick from contacts",
    recentsLabel: "Recent guests",
    whenLabel: "When",
    change: "Change",
    entriesLabel: "Entries",
    peopleLabel: "People",
    fewerPeople: "Fewer people",
    morePeople: "More people",
    noteLabel: "Note for the gate (optional)",
    notePlaceholder: {
      GUEST: "Parking at Block C",
      DELIVERY: "Drop at the gate, I’ll come down",
      STAFF: "Cleaner · ends with tenancy",
      EVENT: "Ada’s birthday · 25 guests max",
    },
    assurance: (unitLabel: string) =>
      `Signed pass for ${unitLabel} · works even if the gate is offline`,
    assuranceNoUnit: "Signed pass · works even if the gate is offline",
    eventLink: "Hosting a party? Make an event pass",
    sharePass: "Share pass",
    continueToNextStep: "Continue",
    saveChanges: "Save changes",
    when: {
      today: (timeRange: string) => `Today · ${timeRange}`,
      tomorrow: (timeRange: string) => `Tomorrow · ${timeRange}`,
      otherDay: (day: string, timeRange: string) => `${day} · ${timeRange}`,
      span: (start: string, end: string) => `${start} – ${end}`,
      nextMinutes: (minutes: number) =>
        minutes === 60
          ? "Next 1 hour"
          : minutes % 60 === 0
            ? `Next ${minutes / 60} hours`
            : `Next ${minutes} minutes`,
      // Not designed: staff and event times are set on their own screens.
      staffNextStep: "Days and hours on the next step",
      eventNextStep: "Date and time on the next step",
    },
    // Not designed (TEN-146).
    nameMissing: {
      GUEST: "Add your guest's name",
      STAFF: "Add your staff member's name",
      EVENT: "Add a name for your event",
    },
    nameTooLong: "Use 60 characters or fewer",
    noteTooLong: "Use 140 characters or fewer",
    accessPaused: (estateName: string, unitLabel: string) =>
      `${estateName} has paused gate access for ${unitLabel}. Contact the estate office.`,
    accessPausedNoHome:
      "Your estate has paused gate access for this home. Contact the estate office.",
    tenancyEnded: "Your tenancy has ended, so new passes can't be made.",
    staffNotAllowed: (estateName: string) =>
      `${estateName} doesn't allow residents to add staff passes.`,
    needsInternet: "Needs internet",
    // Not designed: staff and event passes cannot be made without internet.
    offlineNotice: "No internet. Connect to make this pass.",
    contactsDenied:
      "Gatepass can't see your contacts. Type the name instead.",
    passUpdated: "Pass updated",
    changedElsewhere: "This changed elsewhere. Check and try again.",
    loadingLabel: "Loading the pass",
    notEditableFallback: "This pass can't be changed any more.",
    // Not designed: `PASS_NOT_EDITABLE`, by the status the platform reports.
    notEditable: {
      USED: "This pass has been used, so it can't be changed.",
      EXPIRED: "This pass has expired, so it can't be changed.",
      REVOKED: "This pass was revoked, so it can't be changed.",
      ENDED: "This pass has ended, so it can't be changed.",
      SCHEDULED: "This pass hasn't been revoked.",
      ACTIVE: "This pass hasn't been revoked.",
      PAUSED: "This pass hasn't been revoked.",
    },
    eventLimit: (estateName: string, guestsPerEvent: number) =>
      `${estateName} allows up to ${guestsPerEvent} guests per event.`,
  },

  /** Not designed (G-03) · "When" sheet, TEN-147. */
  whenSheet: {
    title: "When",
    dayLabel: "Day",
    today: "Today",
    tomorrow: "Tomorrow",
    from: "From",
    until: "Until",
    hourLabel: (fieldLabel: string) => `${fieldLabel}, hour`,
    minuteLabel: (fieldLabel: string) => `${fieldLabel}, minute`,
    periodLabel: (fieldLabel: string) => `${fieldLabel}, am or pm`,
    am: "am",
    pm: "pm",
    nextDay: (day: string) => `Ends ${day}`,
    setTime: "Set time",
    deliveryLabel: "Delivery window",
    endBeforeStart: "The end time must be after the start time.",
    endInPast: "This time has already passed.",
    tooLong: (estateName: string, limit: string) =>
      `${estateName} allows guest passes of up to ${limit}.`,
    limitDays: (dayCount: number) =>
      dayCount === 1 ? "1 day" : `${dayCount} days`,
    limitHours: (hourCount: number) =>
      hourCount === 1 ? "1 hour" : `${hourCount} hours`,
    timeSaved: "Time updated",
  },

  /** 20 · Pass ready to share (PassShare.dc.html) */
  share: {
    createdIn: (seconds: number) => `Pass created in ${seconds} s`,
    // Not designed: opened from Pass detail or a list, not right after creating.
    ready: "Pass ready to share",
    done: "Done",
    cardLabel: (typePass: string, name: string) => `${typePass} for ${name}`,
    eyebrow: (typePass: string, estateName: string) =>
      estateName ? `${typePass} · ${estateName}` : typePass,
    visiting: (hostFirstName: string, unitLabel: string) =>
      hostFirstName
        ? `Visiting ${hostFirstName} · ${unitLabel}`
        : `Visiting ${unitLabel}`,
    copy: "Copy",
    copied: "Copied",
    copyCodeLabel: "Copy gate code",
    validLabel: "Valid",
    entriesLabel: "Entries",
    peopleLabel: "People",
    entriesOf: (entriesLeft: number, entriesTotal: number) =>
      `${entriesLeft} of ${entriesTotal}`,
    entriesUnlimited: "Any",
    sendTo: (firstName: string) => `Send to ${firstName}`,
    sendToGuest: "Send to your guest",
    channelsLabel: "Share channels",
    whatsApp: "WhatsApp",
    sms: "SMS",
    copyLink: "Copy link",
    more: "More",
    linkCopied: "Link copied",
    shareFailed: "Couldn't open that. Try another way to share.",
    preview: (firstName: string) => `Preview what ${firstName} sees`,
    previewGuest: "Preview what your guest sees",
    editTime: "Edit time",
    revokePass: "Revoke pass",
    // Share text (PRD TEN-FR-036, Assumption).
    message: (details: {
      guestFirstName: string;
      unitLabel: string;
      estateName: string;
      validity: string;
      gateCode: string;
      link: string | undefined;
    }) =>
      [
        details.guestFirstName ? `Hi ${details.guestFirstName},` : "Hi,",
        `here is your Gatepass for ${[details.unitLabel, details.estateName].filter(Boolean).join(", ")}.`,
        `Valid ${details.validity}.`,
        details.gateCode ? `Code ${details.gateCode}.` : "",
        details.link ?? "",
      ]
        .filter(Boolean)
        .join(" "),
    validityToday: (timeRange: string) => `today ${timeRange}`,
    // A staff pass: "Tue & Fri, 8 am – 2 pm until 14 Jan 2027".
    staffValidity: (daysAndHours: string, lastDay: string) =>
      `${daysAndHours} until ${lastDay}`,
    // Not designed (TEN-148).
    waitingLinkHint: "Link is ready when you're back online",
    needsInternet: "Needs internet",
    notShareable: "This pass can no longer be shared.",
    loadingLabel: "Loading the pass",
  },

  /** 22 · Pass detail (PassDetail.dc.html) */
  detail: {
    shareAgain: "Share again",
    cardLabel: "Pass",
    summary: (typeLabel: string, partySize: number, entryRule: string) =>
      `${typeLabel} · ${people(partySize)} · ${entryRule}`,
    validToday: "Valid today",
    validOn: (day: string) => `Valid ${day}`,
    valid: "Valid",
    gateLabel: "Gate",
    anyGate: (estateName: string) =>
      estateName ? `Any · ${estateName}` : "Any",
    oneGate: (gateName: string, estateName: string) =>
      estateName ? `${gateName} · ${estateName}` : gateName,
    actionsLabel: "Pass actions",
    plusOneHour: "+1 hour",
    edit: "Edit",
    share: "Share",
    revokedBanner:
      "Pass revoked. Gate devices update within seconds, or on their next sync if offline.",
    undo: "Undo",
    undoTooLate: "Too late to undo. Make a new pass.",
    revokePass: "Revoke pass",
    activityHeading: "Activity",
    activityLabel: "Activity, newest first",
    photoPlaceholder: "Gate photo",
    photoNote: (gateName: string, guardName: string) =>
      `Photo taken at ${gateName} by ${guardName}. Deleted automatically after 30 days.`,
    photoNoteNoGuard: (gateName: string) =>
      `Photo taken at ${gateName}. Deleted automatically after 30 days.`,
    // Not designed (TEN-150).
    notFoundTitle: "This pass is no longer available",
    backToPasses: "Back to passes",
    needsInternet: "Needs internet",
    loadingLabel: "Loading the pass",
    accessPaused: (estateName: string) =>
      estateName
        ? `${estateName} has paused gate access for this home. This pass won't work at the gate.`
        : "Gate access is paused for this home. This pass won't work at the gate.",
    activity: {
      created: "Pass created",
      createdDetail: (unitLabel: string) =>
        unitLabel
          ? `Signed for ${unitLabel} · works offline`
          : "Signed · works offline",
      shared: (channel: string) => `Shared on ${channel}`,
      sharedOther: "Shared",
      sharedLink: "Link copied",
      byYou: "By you",
      by: (actorName: string) => `By ${actorName}`,
      channel: { WHATSAPP: "WhatsApp", SMS: "SMS" },
      opened: (guestFirstName: string) =>
        guestFirstName ? `Opened by ${guestFirstName}` : "Opened",
      openedDetail: "Viewed the pass page",
      checkedIn: (gateName: string) =>
        gateName ? `Checked in at ${gateName}` : "Checked in",
      checkedOut: (gateName: string) =>
        gateName ? `Checked out at ${gateName}` : "Checked out",
      verifiedBy: (guardName: string, hasPhoto: boolean) =>
        hasPhoto
          ? `Verified by ${guardName} · photo taken at gate`
          : `Verified by ${guardName}`,
      // Proposed copy: a check-in with a gate photo and no guard named.
      photoTaken: "Photo taken at gate",
      extended: (time: string) => `Extended to ${time}`,
      extendedNoTime: "Pass extended",
      extendedDetail: "Gate devices updated",
      edited: "Pass edited",
      paused: "Pass paused",
      resumed: "Pass resumed",
      revokedByYou: "Revoked by you",
      revokedBy: (actorName: string) => `Revoked by ${actorName}`,
      revokedDetail: "Further entry will be denied",
      revokeUndone: "Revoke undone",
      revokeUndoneDetail: "The pass works again",
      denied: (gateName: string) =>
        gateName ? `Turned away at ${gateName}` : "Turned away",
      allowEarlyAsked: (guardName: string) =>
        guardName
          ? `${guardName} asked you to let them in early`
          : "The gate asked you to let them in early",
      extendAsked: (guardName: string) =>
        guardName
          ? `${guardName} asked you to extend this pass`
          : "The gate asked you to extend this pass",
    },
  },

  /** Not designed · passes made without internet (TEN-147, TEN-148, TEN-152, TEN-153). */
  offline: {
    typeNeedsInternet: "Needs internet",
    tooLong: "Offline passes can last up to 24 hours.",
    noCodesLeft:
      "You've made the most passes you can offline. Connect to make more.",
    connectOnce: "Connect once to keep making passes offline.",
    checkClock: "Check your phone's date and time",
    waitingDetail: "Made offline · will sync when you're back",
    rejected: (name: string, reason: string) =>
      reason
        ? `Pass for ${name} couldn't be saved: ${reason}. This code won't work.`
        : `Pass for ${name} couldn't be saved. This code won't work.`,
    // The middle of the sentence above, by the platform's error code.
    rejectionReasons: {
      PASS_SIGNATURE_INVALID: "it could not be verified",
      PASS_CODE_NOT_RESERVED: "its code was no longer held for you",
      PASS_LIMIT_DURATION: "it lasts longer than 24 hours",
      TENANCY_NOT_ACTIVE: "your tenancy has ended",
      ACCESS_PAUSED: "gate access is paused for this home",
    },
    remove: "Remove",
    removeLabel: (name: string) => `Remove the pass for ${name}`,
    notSaved: "Not saved",
    rejectedNotificationTitle: "A pass couldn't be saved",
    couldNotSign: "We couldn't make this pass on your phone. Connect and try again.",
  },

  /** 23 · Pass revoked (PassRevoked.dc.html) */
  cancelled: {
    heading: "Pass cancelled",
    body: (guestFirstName: string, gateCode: string | undefined) =>
      [
        guestFirstName && gateCode
          ? `${guestFirstName}’s code ${gateCode} no longer works.`
          : gateCode
            ? `The code ${gateCode} no longer works.`
            : "The code no longer works.",
        "Gate phones update within seconds, or on their next sync if offline.",
      ].join(" "),
    guestLabel: "Guest",
    cancelledLabel: "Cancelled",
    toldGuestLabel: "Told guest?",
    toldGuestValue: "Not automatically",
    backToPasses: "Back to passes",
    // Q-12: the 10-second undo, offered here while the window is open.
    undo: (secondsLeft: number) => `Undo · ${secondsLeft} s`,
    undone: "Pass restored",
    messageGuest: (guestFirstName: string) => `Message ${guestFirstName}`,
    // PRD TEN-FR-039 (Assumption); never the pass link.
    message: (guestFirstName: string) =>
      `Hi ${guestFirstName}, I've cancelled your Gatepass for today.`,
    // Event variant (TEN-151).
    eventHeading: "Event ended",
    eventBody: (gateCode: string | undefined) =>
      [
        gateCode
          ? `The shared code ${gateCode} no longer works.`
          : "The shared code no longer works.",
        "Gate phones update within seconds, or on their next sync if offline.",
      ].join(" "),
    eventLabel: "Event",
    endedLabel: "Ended",
    arrivedLabel: "Arrived",
    arrivedValue: (admittedCount: number, guestLimit: number) =>
      `${admittedCount} of ${guestLimit}`,
  },
} as const;
