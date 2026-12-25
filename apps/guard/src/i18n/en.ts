/**
 * Every user-facing string of the guard app, keyed `screen.element`.
 * Screens never contain literals. Design copy is entered verbatim from
 * docs/design-notes/guard.md (including typographic apostrophes); strings
 * for states the design does not draw come from docs/02-guard-app/TICKETS.md.
 * Strings marked "not in the design or tickets" were written for this build
 * and need a copy review.
 */

function plural(count: number, singular: string, pluralForm: string): string {
  return count === 1 ? `1 ${singular}` : `${count} ${pluralForm}`;
}

export const copy = {
  common: {
    wordmark: "Gatepass Guard",
    back: "Back",
    tryAgain: "Try again",
    found: "Found",
    /** Not in the design or tickets. */
    continueLabel: "Continue",
    /** Aria text of the PIN dots: "3 of 4 digits". */
    digitsEntered: (enteredCount: number, length: number) =>
      `${enteredCount} of ${length} digits`,
    deleteKey: "Delete",
    callEstateOffice: "Call estate office",
    /** Not in the design or tickets. */
    offline: "No signal. Connect this phone and try again.",
    rateLimited: "Too many tries. Wait a minute and try again.",
    /** Not in the design or tickets. */
    somethingWentWrong: "Something went wrong. Try again.",
    /** Not in the design or tickets. */
    cannotOpenDialler: "This phone couldn’t open the dialler.",
    /** "Palm Estate, Lekki" */
    estateWithArea: (estateName: string, area: string) =>
      area ? `${estateName}, ${area}` : estateName,
    /** "Gate 1 · Main entrance on Palm Avenue" */
    gateWithDescriptor: (gateName: string, descriptor: string | null) =>
      descriptor ? `${gateName} · ${descriptor}` : gateName,
  },

  /** Development only. */
  developer: {
    routesButton: "Routes",
  },

  /** Start-up failure. Not in the design or tickets. */
  boot: {
    failedHeading: "This gate phone couldn’t start",
    failedBody:
      "Gatepass Guard couldn’t open its saved gate data. Restart the phone. If you see this again, tell the estate office.",
  },

  /** 67 · Set up gate phone (GuardActivate.dc.html) */
  activate: {
    heading: "Set up this gate phone",
    body: "Type the 8-character code from the estate office. It links this phone to one gate.",
    fieldLabel: "Device code",
    helper:
      "The estate manager creates this code in the estate console under Guards. It works once.",
    linkButton: "Link this phone",
    checking: "Checking code…",
    invalidOrExpired:
      "That code isn’t right or has expired. Ask the estate office for a new one.",
    alreadyUsed:
      "This code has already been used. Ask the estate office for a new one.",
    offline: "This phone needs internet to be set up. Connect and try again.",
    unsupportedPhone: "This phone can’t be used as a gate phone",
    revoked:
      "This phone is no longer linked to a gate. Ask the estate office for a new code.",
    alreadyLinked: (gateName: string) =>
      `This phone is already linked to ${gateName}. Linking it again needs a new code from the estate office.`,
  },

  /** FirstSync · not designed; built from 69 · Ready (GuardPinSet.dc.html) */
  firstSync: {
    heading: "Getting the pass list…",
    /** Not in the design or tickets. */
    body: "Keep this phone connected. It only takes a moment.",
    /** Not in the design or tickets. */
    failed:
      "The pass list didn’t download. Check the connection and try again.",
  },

  /** GuardSetupCode · not designed; built from the field of 67 */
  setupCode: {
    heading: "Enter your setup code",
    body: "Type the code the estate office sent to your phone.",
    /** Not in the design or tickets. */
    fieldLabel: "Setup code",
    checking: "Checking code…",
    invalidOrExpired:
      "That code isn’t right or has expired. Ask the estate office to send a new one.",
    addedBy: (addedBy: string) => `Added by ${addedBy}`,
  },

  /** 68 · Welcome (GuardWelcome.dc.html) */
  welcome: {
    addedBy: (addedBy: string) => `Added by ${addedBy}`,
    heading: "Create your shift PIN",
    body: "You’ll type it each time you start a shift on this phone. Don’t share it with other guards.",
    confirmBody: "Type it again to confirm",
    saveButton: "Save PIN",
    mismatch: "Those PINs didn’t match. Try again.",
    weak: "Avoid 1234, 0000 or your birth year.",
  },

  /** 69 · Ready (GuardPinSet.dc.html) */
  pinSet: {
    heading: "You’re on the roster",
    body: (guardFirstName: string, gateName: string) =>
      `${guardFirstName} can now start shifts at ${gateName}. The estate manager has been told.`,
    estateLabel: "Estate",
    postLabel: "Post",
    shiftsLabel: "Shifts",
    supervisorLabel: "Supervisor",
    /** "Day · 7:00 am – 7:00 pm" */
    shiftValue: (templateName: string | null, hours: string) =>
      templateName ? `${templateName} · ${hours}` : hours,
    notRostered: "Not on the roster yet",
    /** "Mr Bayo · 0803 ••• 2214" */
    supervisorValue: (name: string, maskedPhone: string) =>
      `${name} · ${maskedPhone}`,
    goToSignIn: "Go to sign-in",
  },

  /** 70 · Shift sign-in (GuardLogin.dc.html) */
  login: {
    /** "Palm Estate · Gate 1 phone" */
    deviceLine: (estateName: string, gateName: string) =>
      `${estateName} · ${gateName} phone`,
    synced: (time: string) => `Synced ${time}`,
    offlineSynced: (time: string) => `Offline · synced ${time}`,
    offline: "Offline",
    syncing: "Syncing…",
    heading: "Who’s starting a shift?",
    searchPlaceholder: (guardCount: number) =>
      `Search ${plural(guardCount, "guard", "guards")} by name`,
    /** "On today’s roster · day shift" */
    rosterEyebrow: (shiftName: string | null) =>
      shiftName
        ? `On today’s roster · ${shiftName.toLowerCase()} shift`
        : "On today’s roster",
    everyoneElseEyebrow: "Everyone else",
    dueNow: "Due now",
    onShift: "On shift",
    /** "Gate 1 · 7:00 am – 7:00 pm" */
    shiftLine: (gateName: string, hours: string) => `${gateName} · ${hours}`,
    /** "Night shift ended 7:00 am · signed out" */
    signedOutLine: (shiftName: string | null, endTime: string) =>
      `${shiftName ? `${shiftName} shift` : "Shift"} ended ${endTime} · signed out`,
    offToday: "Off today",
    offTodayRelief: "Off today · relief guard",
    showAll: (guardCount: number) =>
      `Show all ${plural(guardCount, "guard", "guards")}`,
    notListed: "Not listed? Ask the estate office to add you.",
    setUpNewPhone: "Set up a new phone",
    noMatch: "No guard with that name. Ask the estate office to add you.",
    /** Not in the design or tickets. */
    noGuardsYet:
      "The guard list isn’t on this phone yet. Connect the phone to get it.",
  },

  /** 71 · Enter PIN (GuardLoginPin.dc.html) */
  loginPin: {
    greeting: (guardFirstName: string) => `Hi ${guardFirstName}`,
    /** "Enter your shift PIN · day shift, 7:00 am – 7:00 pm" */
    subLine: (shiftName: string | null, hours: string) =>
      `Enter your shift PIN · ${shiftName ? `${shiftName.toLowerCase()} shift, ` : ""}${hours}`,
    subLineUnrostered: "Enter your shift PIN · not on today’s roster",
    startShift: "Start shift",
    notYou: (guardFirstName: string) => `Not ${guardFirstName}?`,
    /** "Forgot PIN · 2 tries left" */
    forgotPin: (triesLeft: number) =>
      `Forgot PIN · ${plural(triesLeft, "try", "tries")} left`,
    wrongPin: "Wrong PIN",
    /** Not in the design or tickets. */
    cannotVerifyOffline:
      "No signal, and this phone hasn’t saved your PIN check yet. Connect the phone to sign in.",
    /** Not in the design or tickets. */
    pinChanged: "New PIN saved. Type it to start your shift.",
  },

  /** GuardPinReset · not designed; the field of 67 in a sheet (GRD-134) */
  pinReset: {
    /** Not in the design or tickets: the sheet title repeats the link. */
    title: "Forgot PIN",
    body: "Ask the security lead to reset your PIN. They will text you a reset code.",
    /** Not in the design or tickets. */
    fieldLabel: "Reset code",
    invalidOrExpired: "That code isn’t right or has expired.",
    offline: "Connect to reset your PIN.",
  },

  /** 72 · Device locked (GuardLocked.dc.html) */
  locked: {
    heading: "Too many wrong PINs",
    bodyOneMinute:
      "This device is locked for a minute. The estate office has been told.",
    bodyMinutes: (minutes: number) =>
      `This device is locked for ${minutes} minutes. The estate office has been told.`,
    /** Not in the design or tickets: screen-reader label of the countdown. */
    countdownLabel: (countdown: string) => `Unlocks in ${countdown}`,
    backToSignIn: "Back to sign-in",
  },

  /** 73 · Start shift (GuardShiftStart.dc.html) */
  shiftStart: {
    heading: "Your shift today",
    setBy: (estateName: string) => `Set by ${estateName} security`,
    supervisor: (name: string, maskedPhone: string) =>
      `Supervisor · ${name} · ${maskedPhone}`,
    officeNoteLead: "Only the estate office can change gates or hours. ",
    officeNoteLink: "Call the office",
    officeNoteTail: " if this is wrong.",
    unrosteredTitle: "Not on today’s roster",
    unrosteredBody: (gateName: string) => `Relief shift at ${gateName}`,
    /** "Handover from Bayo · night shift" */
    handoverEyebrow: (guardName: string, shiftName: string | null) =>
      shiftName
        ? `Handover from ${guardName} · ${shiftName.toLowerCase()} shift`
        : `Handover from ${guardName}`,
    /** Not in the design or tickets: the group title when nobody handed over. */
    handoverEyebrowNone: "Handover",
    visitorsInside: (visitorCount: number) =>
      `${plural(visitorCount, "visitor", "visitors")} still inside`,
    noVisitorsInside: "No visitors inside",
    noteFrom: (guardName: string) => `Note from ${guardName}`,
    quotedNote: (note: string) => `“${note}”`,
    incidentsLastNight: (incidentCount: number) =>
      `${plural(incidentCount, "incident", "incidents")} last night`,
    noHandoverTitle: "No handover note",
    noHandoverBody: "Nobody handed over before you",
    /** Not in the design or tickets: title of the announcements strip. */
    announcementsEyebrow: "From the estate office",
    passListReady: "Pass list up to date",
    passListStale: "Pass list may be out of date",
    /** "214 valid passes · synced 6:58 am" */
    passListDetail: (validPassCount: number | null, time: string | null) =>
      [
        validPassCount === null
          ? null
          : plural(validPassCount, "valid pass", "valid passes"),
        time === null ? null : `synced ${time}`,
      ]
        .filter(Boolean)
        .join(" · "),
    passListStaleDetail: (validPassCount: number | null, time: string | null) =>
      [
        validPassCount === null
          ? null
          : plural(validPassCount, "valid pass", "valid passes"),
        time === null ? null : `last synced ${time}`,
      ]
        .filter(Boolean)
        .join(" · "),
    ready: "Ready",
    offline: "Offline",
    syncing: "Syncing…",
    beginShift: "Begin shift",
  },

  /** Labels of queued uploads, listed on 94 · Offline sync. */
  outbox: {
    shiftStart: (guardFirstName: string) => `Shift start · ${guardFirstName}`,
  },
} as const;
