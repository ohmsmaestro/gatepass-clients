/**
 * 24 · Recurring staff pass, 25 · Event pass, the guest-list editor,
 * 26 · Event arrivals and the host-request sheet. Design copy is verbatim;
 * strings for states the design does not draw come from docs/01-tenant-app/TICKETS.md (TEN-155 to TEN-158,
 * TEN-161) and PRD.md, and are marked "Not designed".
 */
function names(nameCount: number): string {
  return nameCount === 1 ? "1 name" : `${nameCount} names`;
}

function people(peopleCount: number): string {
  return peopleCount === 1 ? "1 person" : `${peopleCount} people`;
}

export const staffAndEventPassesCopy = {
  /** 24 · Recurring staff pass (StaffPass.dc.html) */
  staff: {
    title: "Staff pass",
    identity: (roleLabel: string, sinceMonth: string) =>
      sinceMonth ? `${roleLabel} · since ${sinceMonth}` : roleLabel,
    monthNames: [
      "January",
      "February",
      "March",
      "April",
      "May",
      "June",
      "July",
      "August",
      "September",
      "October",
      "November",
      "December",
    ],
    monthAndYear: (monthName: string, year: number) => `${monthName} ${year}`,
    daysLabel: "Days",
    dayLetters: ["M", "T", "W", "T", "F", "S", "S"],
    dayNames: [
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
      "Sunday",
    ],
    pickOneDay: "Pick at least one day",
    arrivesFrom: "Arrives from",
    leavesBy: "Leaves by",
    // Not designed (TEN-155).
    leaveAfterArrive: "“Leaves by” must be after “Arrives from”.",
    setTime: "Set time",
    hoursLabel: "Hours",
    pauseTitle: "Pause pass",
    pauseDetail: "For leave or travel. Gate will deny until resumed.",
    alertsTitle: "Arrival alerts",
    // Design: "Tell me when she checks in and out" (production-neutral, TEN-155).
    alertsDetail: "Tell me when they check in and out",
    thisMonth: "This month",
    visitsLabel: "Visits",
    visitsValue: (daysCame: number, daysExpected: number) =>
      `${daysCame} of ${daysExpected} expected days`,
    statsLabel: "Visits this month",
    averageLabel: "Average time on site",
    lastVisitLabel: "Last visit",
    // Not designed (TEN-155).
    noVisits: "No visits yet",
    endsWithTenancy: (endDate: string) =>
      `Ends automatically on ${endDate} with your tenancy unless renewed.`,
    endPass: "End staff pass",
    endTitle: (firstName: string) =>
      firstName ? `End ${firstName}’s pass?` : "End this pass?",
    // Design: "Her code 305 118 stops working at once." (production-neutral).
    endBody: (gateCode: string | undefined) =>
      gateCode
        ? `The code ${gateCode} stops working at once.`
        : "The code stops working at once.",
    endConfirm: "End pass",
    endCancel: "Keep pass",
    ended: "Staff pass ended",
    // Not designed (TEN-155): states.
    loadingLabel: "Loading staff pass",
    saveFailed: "Couldn’t save that change. Try again.",
    // Not designed: the staff photo. The tile is the control; these are
    // the sheet, the upload states and the hint on a new pass.
    addPhoto: "Add a photo",
    changePhoto: "Change photo",
    photoSheetTitle: "Staff photo",
    takePhoto: "Take a photo",
    chooseFromLibrary: "Choose from your photos",
    removePhoto: "Remove photo",
    photoUploading: "Uploading the photo",
    photoHint: "Add a photo so guards know who to expect. Optional.",
    photoAdded: "Photo added",
    photoTooLarge: "That file is too big (max 5 MB).",
    photoWrongType: "Use a photo (JPG or PNG).",
    photoPermissionDenied:
      "Gatepass can’t open your photos. Allow access in your phone’s settings.",
    photoUploadFailed: "We couldn’t upload that photo. Try again.",
    pausedByEstate: "Paused by estate",
    notFoundTitle: "This staff pass is no longer available.",
    backToPasses: "Back to passes",
    // Not designed (G-05): create mode.
    nameLabel: "Staff name",
    namePlaceholder: "e.g. Mama Ada",
    nameMissing: "Enter the staff member’s name",
    nameTooLong: "Use 60 characters or fewer",
    roleLabel: "Role",
    roles: {
      CLEANER: "Cleaner",
      DRIVER: "Driver",
      NANNY: "Nanny",
      COOK: "Cook",
      OTHER: "Other",
    },
    // The role a pass carries when "Other" is chosen.
    otherRoleLabel: "Staff",
    noteLabel: "Note for the gate (optional)",
    noteTooLong: "Use 140 characters or fewer",
    create: "Create staff pass",
  },

  /** 25 · Event pass (EventPass.dc.html) */
  event: {
    title: "Event pass",
    nameLabel: "Event name",
    namePlaceholder: "e.g. Ada’s 30th birthday",
    nameMissing: "Give the event a name",
    nameTooLong: "Use 60 characters or fewer",
    dateLabel: "Date",
    timeLabel: "Time",
    timeTitle: "Event time",
    from: "From",
    until: "Until",
    setTime: "Set time",
    nextDay: (dayText: string) => `Ends ${dayText}`,
    // Not designed (TEN-156).
    endInPast: "The event must end in the future.",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    guestLimitTitle: "Guest limit",
    guestLimitDetail: "One shared code, counted at the gate",
    fewerGuests: "Fewer guests",
    moreGuests: "More guests",
    whoLabel: "Who can use it",
    modeOpen: "Anyone with the code",
    modeList: "Guest list",
    modeOpenBody:
      "Share one code in your group chat. Entry stops after the guest limit.",
    modeListBody:
      "Only names on your list get in. Guards tick names off as guests arrive.",
    guestListRow: "Guest list",
    guestListCount: names,
    // Not designed (TEN-157).
    guestListEmpty: "Add at least one name to your guest list.",
    drivingTitle: "Guests are driving",
    drivingDetail: "Ask for plate numbers at the gate",
    capNote: (estateName: string, guestsPerEvent: number) =>
      `${estateName} allows up to ${guestsPerEvent} guests per event. Larger events need estate approval.`,
    contactOffice: "Contact the estate office.",
    create: "Create event pass",
    creating: "Creating event pass",
  },

  /** Not designed (G-06): the event guest-list editor (TEN-157). */
  guestList: {
    title: "Guest list",
    nameLabel: "Name",
    plateLabel: "Plate number (optional)",
    peopleLabel: "People",
    fewerPeople: "Fewer people",
    morePeople: "More people",
    add: "Add",
    nameMissing: "Enter a name",
    total: (nameCount: number, peopleCount: number) =>
      `${names(nameCount)} · ${people(peopleCount)}`,
    overLimit: (guestLimit: number) =>
      `That’s more than your guest limit of ${guestLimit}.`,
    emptyTitle: "No names yet",
    emptyBody: "Add the people you’re expecting.",
    extraPeople: (extraCount: number) => `+ ${extraCount}`,
    remove: "Remove",
    removeLabel: (name: string) => `Remove ${name}`,
    listLabel: "Names on the list",
    done: "Done",
  },

  /** 26 · Event arrivals (EventLive.dc.html) */
  live: {
    chipLive: "Live",
    // Not designed (TEN-158).
    chipUpcoming: "Upcoming",
    chipEnded: "Ended",
    ringLabel: (admittedCount: number, guestLimit: number) =>
      `${admittedCount} of ${guestLimit} arrived`,
    ofLimit: (guestLimit: number) => `of ${guestLimit}`,
    cardLabel: "Event summary",
    sharedCode: "Shared code",
    untilTime: (dayText: string, endTime: string) =>
      `${dayText} · until ${endTime}`,
    actionsLabel: "Event actions",
    plusFive: "+5",
    plusFiveLabel: "Raise the guest limit by 5",
    share: "Share",
    end: "End",
    arrivals: "Arrivals",
    arrivalName: (name: string, partySize: number) =>
      partySize > 1 ? `${name} + ${partySize - 1}` : name,
    arrivalWithPlate: (gate: string, plate: string) =>
      `${gate} · plate ${plate}`,
    arrivalOnFoot: (gate: string) => `${gate} · on foot`,
    // Not designed (TEN-158).
    noArrivals: "No arrivals yet",
    atEstateCap: (estateName: string, guestsPerEvent: number) =>
      `${estateName} allows up to ${guestsPerEvent} guests per event.`,
    endTitle: "End this event?",
    endBody: "The shared code stops working at once.",
    endConfirm: "End event",
    endCancel: "Keep event",
    loadingLabel: "Loading event",
    notFoundTitle: "This event is no longer available.",
    arrivalsFailed: "Couldn’t load arrivals. Tap to retry",
  },

  /** Not designed (G-12): the guard "ask host" sheet over 22 · Pass detail (TEN-161). */
  hostRequest: {
    earlyTitle: (
      guardFirstName: string | undefined,
      gateName: string | undefined,
      guestFirstName: string,
    ) => {
      const guest = guestFirstName || "your guest";
      const asker = guardFirstName
        ? gateName
          ? `${guardFirstName} at ${gateName}`
          : guardFirstName
        : gateName
          ? `The guard at ${gateName}`
          : "The guard";
      return `${asker} asks: let ${guest} in now?`;
    },
    letInNow: "Let in now",
    notYet: "Not yet",
    expiredTitle: (guestFirstName: string, endTime: string) =>
      guestFirstName
        ? `${guestFirstName}’s pass ended at ${endTime}. Extend by 1 hour?`
        : `This pass ended at ${endTime}. Extend by 1 hour?`,
    plusOneHour: "+1 hour",
    no: "No",
    loadingLabel: "Loading the request",
  },
} as const;
