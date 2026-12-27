/**
 * Every user-facing string of the guard app, keyed `screen.element`.
 * Screens never contain literals. Design copy is entered verbatim from
 * docs/design-notes/guard.md (including typographic apostrophes); strings
 * for states the design does not draw come from docs/02-guard-app/TICKETS.md.
 * Strings marked "not in the design or tickets" were written for this build
 * and need a copy review.
 *
 * This typed object is the string resource of the app (GRD-109): keys are
 * checked at compile time and strings with a number or a name in them are
 * functions, which a JSON file cannot hold. The Pidgin locale (`pcm.ts`) is
 * typed against it. Lint (`apps/guard/eslint.rules.mjs`) fails a literal in
 * JSX, so copy can only come from here.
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
    /**
     * Not in the design or tickets: the platform refused this build
     * (`426 APP_UPDATE_REQUIRED`). The gate keeps working from the phone's
     * own pass list, so this is a note, never a blocking screen.
     */
    updateRequired:
      "This phone needs an app update. Tell the estate office. You can keep checking passes.",
    /** Not in the design or tickets. */
    somethingWentWrong: "Something went wrong. Try again.",
    /** Not in the design or tickets. */
    cannotOpenDialler: "This phone couldn’t open the dialler.",
    /** "Battery low. Plug this phone in." */
    batteryLow: "Battery low. Plug this phone in.",
    /** Not in the design or tickets. */
    cancel: "Cancel",
    /** Not in the design or tickets. */
    done: "Done",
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
    /** 70, on a phone that is not a managed kiosk (`KIOSK_ENFORCED = warn`). */
    phoneNotLocked: "This phone isn’t locked to Gatepass",
    /** Not in the design: the phone looks rooted (GRD-184). */
    phoneRooted:
      "This phone looks rooted. Tell the estate office: a gate phone must not be rooted.",
    notListed: "Not listed? Ask the estate office to add you.",
    setUpNewPhone: "Set up a new phone",
    noMatch: "No guard with that name. Ask the estate office to add you.",
    /** Not in the design or tickets. */
    noGuardsYet:
      "The guard list isn’t on this phone yet. Connect the phone to get it.",
    pinWasReset:
      "Your PIN was reset. Ask the security lead for your reset code.",
    /** Not in the design or tickets: `guard.signed_out` with `GUARD_REMOVED`. */
    guardWasRemoved:
      "You were signed out because you are no longer on this estate’s guard list. Speak to the security lead.",
    /** Not in the design or tickets: a shift the estate closed by itself. */
    shiftWasClosed:
      "Your shift was closed because it ran past its end. Sign in to start a new one.",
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
    /** "Set by Palm Estate security", as the platform words it. */
    setByName: (setBy: string) => `Set by ${setBy}`,
    supervisor: (name: string, maskedPhone: string) =>
      `Supervisor · ${name} · ${maskedPhone}`,
    /** "Plumber · House 7" */
    visitorInside: (label: string, unitLabel: string | null) =>
      unitLabel ? `${label} · ${unitLabel}` : label,
    /** "Denied entry · unknown car · 2:40 am" */
    incidentLine: (title: string, detail: string | null, time: string) =>
      [title, detail, time].filter(Boolean).join(" · "),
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
    /**
     * "2 incidents last night" after a night shift (the design); after any
     * other shift it names that shift ("5 incidents on the day shift"), and
     * "on the last shift" when the shift has no name.
     */
    incidentsLastNight: (incidentCount: number, shiftName: string | null) => {
      const incidents = plural(incidentCount, "incident", "incidents");
      if (shiftName === null) {
        return `${incidents} on the last shift`;
      }
      return shiftName.toLowerCase() === "night"
        ? `${incidents} last night`
        : `${incidents} on the ${shiftName.toLowerCase()} shift`;
    },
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
    /** Not in the design or tickets. */
    shiftEnd: (guardFirstName: string) => `Shift end · ${guardFirstName}`,
    /** Not in the design or tickets. */
    handover: (guardFirstName: string) => `Handover · ${guardFirstName}`,
    checkIn: (visitorName: string) => `Check-in · ${visitorName}`,
    checkOut: (visitorName: string) => `Check-out · ${visitorName}`,
    deniedUnknownCode: "Denied · unknown code",
    /** Not in the design or tickets: a denial of a known pass. */
    denied: (visitorName: string) => `Denied · ${visitorName}`,
    /** "Walk-in · Mama Tunde" */
    walkIn: (visitorName: string) => `Walk-in · ${visitorName}`,
    /** Not in the design or tickets. */
    walkInCancel: (visitorName: string) => `Walk-in cancelled · ${visitorName}`,
    /** Not in the design or tickets. */
    callOutcome: (calleeName: string) => `Call · ${calleeName}`,
    /** Not in the design or tickets: "Incident · Refused ID". */
    incident: (typeLabel: string) => `Incident · ${typeLabel}`,
    /** Not in the design or tickets. */
    sos: (typeLabel: string) => `Emergency alert · ${typeLabel}`,
    /** Not in the design or tickets. */
    sosCancel: "Emergency alert cancelled",
    /** Not in the design or tickets. */
    sosSeen: "Emergency alert seen",
    /** Not in the design or tickets. */
    sosOnTheWay: "Emergency alert · on the way",
    /** Not in the design or tickets: "Photo · 2:12 pm". */
    photo: (time: string) => `Photo · ${time}`,
  },

  /** Full weekday names, Sunday first (the order of a pass's day mask). */
  weekdays: [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ],
  /** Day ranges of a staff schedule. Not in the design or tickets. */
  days: {
    everyDay: "every day",
    weekdays: "Monday to Friday",
    /** "Tuesday and Thursday", "Monday, Wednesday and Friday" */
    list: (dayNames: readonly string[]) =>
      dayNames.length <= 1
        ? (dayNames[0] ?? "")
        : `${dayNames.slice(0, -1).join(", ")} and ${dayNames[dayNames.length - 1]}`,
  },

  /** Words shared by the verdict screens (75–83). */
  pass: {
    typeGuest: "Guest",
    typeDelivery: "Delivery",
    typeStaff: "Staff",
    typeEvent: "Event",
    /** 88: the on-site category of a visitor without a pass. */
    typeWalkIn: "Walk-in",
    /** "1 person", "3 people" */
    people: (partySize: number) => plural(partySize, "person", "people"),
    /** A pass that names nobody. Not in the design or tickets. */
    unnamedGuest: "Guest",
    dispatchRider: "Dispatch rider",
    guests: "Guests",
    host: "Host",
    unit: "Unit",
    backToScanner: "Back to scanner",
    nextVisitor: "Next visitor",
    checkIn: "Check in",
    logDenial: "Log denial",
    denyEntry: "Deny entry",
    callHost: "Call host",
    /** "Denial logged at 2:14 pm with your name and Gate 1." */
    denialLogged: (time: string, gateName: string) =>
      `Denial logged at ${time} with your name and ${gateName}.`,
    /** "Not synced since 1:52 pm. Call the host if unsure." */
    staleStrip: (time: string | null) =>
      time === null
        ? "Not synced yet. Call the host if unsure."
        : `Not synced since ${time}. Call the host if unsure.`,
    /** Not in the design or tickets: the pass was let in a moment ago on this phone. */
    alreadyCheckedIn: "This pass has just been checked in.",
    /** Not in the design or tickets. */
    couldNotSave: "That wasn’t saved. Try again.",
    /** Watchlist warning on a Check screen. Not in the design or tickets. */
    watchlistWarn: (reason: string) => `On the estate watchlist: ${reason}`,
    anotherGate: "another gate",
  },

  /** 74 · Scan or enter code (GuardScan.dc.html) */
  scan: {
    /** "Palm Estate · until 7 pm" */
    subtitle: (estateName: string, shiftEnd: string | null) =>
      shiftEnd === null ? estateName : `${estateName} · until ${shiftEnd}`,
    sos: "SOS",
    sosLabel: "Emergency alert",
    menu: "Menu",
    entries: "Entries",
    inside: "Inside",
    denied: "Denied",
    modeLabel: "Verify mode",
    scanQr: "Scan QR",
    enterCode: "Enter code",
    chipOffline: "Offline",
    chipSynced: "Synced",
    chipSyncing: "Syncing…",
    chipCheckClock: "Check clock",
    pointAtQr: "Point at the guest's QR",
    /** "Works offline · 312 passes saved on this phone" */
    worksOffline: (passCount: number) =>
      `Works offline · ${plural(passCount, "pass", "passes")} saved on this phone`,
    simulateScan: "Simulate a scan",
    /** Only in builds with `SIMULATE_SCAN` on. */
    simulateScanPlaceholder: "Paste a GP1 token",
    cameraPermission: "Allow the camera to scan passes",
    openSettings: "Open settings",
    cameraPermissionHelp: "You can still type the 6-digit code.",
    cannotRead: "Can’t read it? Type the 6-digit code.",
    cameraError: "Camera isn’t working. Type the code.",
    /** Not in the design: the viewfinder after 30 s without a scan. */
    cameraPaused: "Camera paused to save battery. Tap to scan.",
    torchOn: "Turn the light on",
    torchOff: "Turn the light off",
    /** Not in the design: a QR that is not a Gatepass code. */
    notGatepassCode: "That isn’t a Gatepass code.",
    codeLabel: "6-digit code",
    clear: "Clear",
    verifyCode: "Verify code",
    noPass: "No pass",
    onSite: "On site",
    /** Screen-reader text of the on-site badge. */
    onSiteCount: (insideCount: number) => `On site, ${insideCount} inside`,
    outboxWarning:
      "This phone has a lot waiting to upload. Tell the estate office.",
    /** "Chinedu Eze overstayed by 2 h 48 min" */
    overstayBanner: (visitorName: string, duration: string) =>
      `${visitorName} overstayed by ${duration}`,
    checkOut: "Check out",
  },

  /** 75 · Pass valid (GuardResult.dc.html) */
  result: {
    /** "Verified offline · 0.2 s" */
    verifiedOffline: (seconds: string) => `Verified offline · ${seconds} s`,
    verifiedOnline: (seconds: string) => `Verified · ${seconds} s`,
    allow: "Allow",
    validGuestToday: "Valid guest pass for today",
    cardTitle: "Visitor details",
    /** "Guest · 1 person" */
    guestLine: (partySize: number) =>
      `Guest · ${plural(partySize, "person", "people")}`,
    timeWindow: "Time window",
    /** "until 6:00 pm" */
    until: (time: string) => `until ${time}`,
    /** "Note from host: park at Block C" */
    noteFromHost: (note: string) => `Note from host: ${note}`,
    addPhoto: "Add photo",
    addPlate: "Add plate",
    /** "Checked in at 2:14 pm. Adaeze has been notified." */
    checkedIn: (time: string, hostFirstName: string) =>
      `Checked in at ${time}. ${hostFirstName} has been notified.`,
    checkedInOffline: (time: string, hostFirstName: string) =>
      `Checked in at ${time}. ${hostFirstName} will be notified when signal returns.`,
  },

  /** 76 · Check ID (GuardCheck.dc.html) */
  check: {
    word: "CHECK",
    /** "Pass starts at 2:00 pm. Guest is 40 minutes early." */
    early: (startTime: string, earlyBy: string) =>
      `Pass starts at ${startTime}. Guest is ${earlyBy} early.`,
    /** "40 minutes", "1 hour 10 minutes" */
    earlyBy: (totalMinutes: number) => {
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      return [
        hours > 0 ? plural(hours, "hour", "hours") : null,
        minutes > 0 || hours === 0
          ? plural(minutes, "minute", "minutes")
          : null,
      ]
        .filter(Boolean)
        .join(" ");
    },
    /** "Guest · 1 person · 2:00 – 6:00 pm" */
    passLine: (typeLabel: string, people: string, window: string) =>
      `${typeLabel} · ${people} · ${window}`,
    /** "Note: Park at Block C" */
    note: (note: string) => `Note: ${note}`,
    askHostNow: "Ask host to allow now",
    /** "Asking Adaeze…" */
    asking: (hostFirstName: string) => `Asking ${hostFirstName}…`,
    /** "Adaeze extended the pass. You can check Kemi in." */
    allowed: (hostFirstName: string, guestFirstName: string) =>
      `${hostFirstName} extended the pass. You can check ${guestFirstName} in.`,
    declined: (hostFirstName: string) => `${hostFirstName} said not yet.`,
    noAnswer: (hostFirstName: string) => `No answer from ${hostFirstName}.`,
    /** "Ada’s 30th is full. 25 of 25 already in." */
    eventFull: (eventName: string, admitted: number, limit: number) =>
      `${eventName} is full. ${admitted} of ${limit} already in.`,
    /** "This pass is for Gate 2." */
    otherGate: (gateTag: string) => `This pass is for ${gateTag}.`,
    letInHere: "Let in here",
    notSynced: "Pass not synced yet — scan the QR or call the host",
    cannotConfirm: "This phone can’t confirm the pass. Call the host.",
    clockDoubt: "This phone’s clock may be wrong. Call the host.",
    /** Card title when the phone knows nothing certain about the pass. Not in the design. */
    unconfirmedPass: "Pass not confirmed",
    /** "Code 482 913" */
    codeLine: (formattedCode: string) => `Code ${formattedCode}`,
    /** Not in the design or tickets: the event without a name. */
    thisEvent: "This event",
  },

  /** 77 · Entry denied (GuardDeny.dc.html) */
  deny: {
    word: "DENY",
    /** "Host cancelled this pass at 1:05 pm" */
    cancelled: (time: string) => `Host cancelled this pass at ${time}`,
    /** "Guest · 1 person · cancelled" */
    cancelledLine: (typeLabel: string, people: string) =>
      `${typeLabel} · ${people} · cancelled`,
    /** Not in the design: the card line of the other deny reasons. */
    passLine: (typeLabel: string, people: string) => `${typeLabel} · ${people}`,
    callHostInstead: "Call host instead",
    /** "This pass was already used at 2:14 pm at Gate 1." */
    alreadyUsedAt: (time: string, gateName: string) =>
      `This pass was already used at ${time} at ${gateName}.`,
    /** The platform says it was used, with no visit on this phone. Not in the design. */
    alreadyUsed: "This pass was already used.",
    /** "House 12 paused this pass." */
    passPaused: (unitLabel: string) => `${unitLabel} paused this pass.`,
    /** "The estate has paused visitors for House 12." */
    accessPaused: (unitLabel: string) =>
      `The estate has paused visitors for ${unitLabel}.`,
    ended: "This pass has ended.",
  },

  /** 78 · Delivery pass (GuardDelivery.dc.html) */
  delivery: {
    letIn: "Let in",
    /** "Delivery for House 21. Drop at the door, 15 minutes max." */
    reason: (unitLabel: string, limitMinutes: number) =>
      `Delivery for ${unitLabel}. Drop at the door, ${limitMinutes} minutes max.`,
    cardTitle: "Pass details",
    /** "Delivery · Jumia · expected 3:00 – 3:30 pm" */
    passLine: (company: string | null, window: string) =>
      company === null
        ? `Delivery · expected ${window}`
        : `Delivery · ${company} · expected ${window}`,
    idStrip: "Rider leaves ID card at the gate until checkout",
    holdId: "Hold ID",
    plate: "Plate",
    /** "Check in · timer 15 min" */
    checkIn: (limitMinutes: number) => `Check in · timer ${limitMinutes} min`,
  },

  /** 79 · Staff pass (GuardStaffResult.dc.html) */
  staff: {
    letIn: "Let in",
    /** "Regular staff. Allowed today, Tuesday, 8:00 am – 2:00 pm." */
    reason: (weekday: string, hours: string) =>
      `Regular staff. Allowed today, ${weekday}, ${hours}.`,
    /** Not in the design: a staff pass whose schedule the phone does not hold. */
    reasonNoSchedule: "Regular staff. Allowed today.",
    /** "Cleaner · staff pass since March 2026" */
    passLine: (roleLabel: string | null, since: string | null) =>
      [
        roleLabel ?? "Staff",
        since === null ? null : `staff pass since ${since}`,
      ]
        .filter(Boolean)
        .join(" · "),
    worksFor: "Works for",
    thisMonth: "This month",
    visits: (visitCount: number) => plural(visitCount, "visit", "visits"),
    checkFace: "Check the face against the photo",
    photoMatches: "Photo matches the one on file",
    noPhoto: "No photo on file. Check with the house if unsure.",
    notThePerson: "This isn’t the person",
  },

  /** 80 · Event pass (GuardEvent.dc.html) */
  event: {
    letIn: "Let in",
    /** "Ada’s 30th · House 12. Shared code, counted per person." */
    reason: (eventName: string, unitLabel: string) =>
      `${eventName} · ${unitLabel}. Shared code, counted per person.`,
    /** Guest-list mode. Not in the design. */
    reasonGuestList: (eventName: string, unitLabel: string) =>
      `${eventName} · ${unitLabel}. Tick each guest on the list.`,
    /** "Event · until 11:00 pm · host Adaeze Obi" */
    passLine: (untilTime: string, hostName: string) =>
      `Event · until ${untilTime} · host ${hostName}`,
    peopleInCar: "People in this car",
    /** "17 of 25 already in" (+ " · count may be behind") */
    alreadyIn: (admitted: number, limit: number, isBehind: boolean) =>
      `${admitted} of ${limit} already in${isBehind ? " · count may be behind" : ""}`,
    fewer: "One fewer",
    more: "One more",
    /** "Let 3 in · 20 of 25" */
    letPeopleIn: (partySize: number, admittedAfter: number, limit: number) =>
      `Let ${partySize} in · ${admittedAfter} of ${limit}`,
    searchGuests: "Search the guest list",
    /** Not in the design or tickets. */
    guestArrived: "Arrived",
    /** Not in the design or tickets. */
    noGuestMatch: (searchText: string) =>
      `Nobody on the list matches “${searchText}”`,
    defaultName: "Event",
  },

  /** 81 · Pass expired (GuardExpired.dc.html) */
  expired: {
    word: "Check",
    /** "This pass ended at 6:00 pm. It’s now 6:42 pm." */
    ended: (endTime: string, nowTime: string) =>
      `This pass ended at ${endTime}. It’s now ${nowTime}.`,
    /** "Guest · 1 person · today 2:00 – 6:00 pm" */
    passLine: (typeLabel: string, people: string, window: string) =>
      `${typeLabel} · ${people} · ${window}`,
    today: (window: string) => `today ${window}`,
    strip: "Ask the host to extend it, or treat as a visitor without a pass",
    /** "Ask Adaeze to extend" */
    askToExtend: (hostFirstName: string) => `Ask ${hostFirstName} to extend`,
    treatAsNoPass: "Treat as no pass",
    /** "Mama Ada is allowed Tuesday, 8:00 am – 2:00 pm. It’s now Thursday, 9:10 am." */
    outsideSchedule: (
      staffName: string,
      allowedDays: string,
      hours: string,
      nowWeekday: string,
      nowTime: string,
    ) =>
      `${staffName} is allowed ${allowedDays}, ${hours}. It’s now ${nowWeekday}, ${nowTime}.`,
  },

  /** 82 · Pass not valid (GuardInvalid.dc.html) */
  invalid: {
    word: "Stop",
    /** "This code was cancelled by the resident at 1:05 pm." */
    cancelled: (time: string) =>
      `This code was cancelled by the resident at ${time}.`,
    /** "Guest · code 482 913 · cancelled" */
    cancelledLine: (typeLabel: string, formattedCode: string) =>
      `${typeLabel} · code ${formattedCode} · cancelled`,
    cancelledBy: "Cancelled by",
    /** Not in the design: who cancelled is not on the phone. */
    theResident: "The resident",
    strip: "Don’t argue. Call the resident if the visitor insists.",
    callResident: "Call resident",
    report: "Report",
    turnAway: "Turn away",
    unknownCode: "This code isn’t on this phone.",
    /** The platform was asked and knows no pass with the code. Not in the design. */
    unknownCodeConfirmed: "This code is not valid. No pass has it.",
    /** "Code 482 913" */
    codeLine: (formattedCode: string) => `Code ${formattedCode}`,
    /** Card title of a QR the phone cannot trust. Not in the design. */
    unknownPass: "Unknown pass",
    otherEstate: "This pass is for another estate.",
    /** Bad signature, unknown key or unreadable token. Not in the design. */
    notGenuine: "This phone can’t read this pass as a Gatepass pass.",
    watchlistTitle: "On the estate watchlist",
    /** Not in the design: the strip of a watchlist stop. */
    watchlistStrip: "Don’t let this person in. Call the estate office.",
    /** "Turned away at 2:14 pm. …" reuses `pass.denialLogged`. */
  },

  /** 83 · Checked in (GuardCheckedIn.dc.html) */
  checkedIn: {
    /** "Kemi is checked in" */
    title: (firstName: string) => `${firstName} is checked in`,
    /** "3 people are checked in" */
    titlePeople: (partySize: number) =>
      partySize === 1
        ? "1 person is checked in"
        : `${partySize} people are checked in`,
    body: (hostFirstName: string) =>
      `${hostFirstName} got a notification. The visit is on the on-site list until checkout.`,
    bodyOffline: (hostFirstName: string) =>
      `${hostFirstName} will get a notification when signal returns. The visit is on the on-site list until checkout.`,
    /** "15 minutes on the clock. ID card held at the gate." */
    bodyDelivery: (limitMinutes: number, isIdHeld: boolean) =>
      `${limitMinutes} minutes on the clock.${isIdHeld ? " ID card held at the gate." : ""}`,
    /** "20 of 25 for Ada’s 30th." */
    bodyEvent: (admitted: number, limit: number, eventName: string) =>
      `${admitted} of ${limit} for ${eventName}.`,
    /** "Allowed until 4:17 pm." */
    bodyWalkIn: (time: string) => `Allowed until ${time}.`,
    gate: "Gate",
    host: "Host",
    plate: "Plate",
    guard: "Guard",
    /** "Gate 1 · 2:14 pm" */
    gateValue: (gateName: string, time: string) => `${gateName} · ${time}`,
    /** "House 12 · Adaeze Obi" */
    hostValue: (unitLabel: string, hostName: string) =>
      `${unitLabel} · ${hostName}`,
    /** "Musa A." */
    guardValue: (firstName: string, lastName: string) =>
      lastName ? `${firstName} ${lastName.charAt(0)}.` : firstName,
    seeOnSite: "See who is on site",
  },

  /** PlateSheet · not designed; one upper-case field (GRD-143) */
  plate: {
    title: "Plate number",
    placeholder: "KJA 221 HG",
    save: "Save plate",
    /** Not in the design or tickets. */
    addPhoto: "Add plate photo",
    /** Not in the design or tickets. */
    photoAdded: "Plate photo added",
  },
  /** CaptureSheet · not designed; shutter, "Retake", "Use photo" (GRD-143) */
  capture: {
    /** Not in the design or tickets: titles by what is photographed. */
    titles: {
      GATE_PHOTO: "Visitor photo",
      ID_PHOTO: "Photo of the ID",
      PLATE_PHOTO: "Plate photo",
      INCIDENT_PHOTO: "Incident photo",
    },
    /** Screen-reader label of the shutter. Not in the design or tickets. */
    shutter: "Take photo",
    retake: "Retake",
    usePhoto: "Use photo",
    /** Not in the design or tickets. */
    noCamera: "Camera isn’t working. Carry on without a photo.",
    /** Not in the design or tickets. */
    permission: "Allow the camera to take photos",
    /** Not in the design or tickets. */
    failed: "The photo couldn’t be taken. Try again.",
  },
  /** ConfirmDialog · not designed; a question with two answers */
  confirm: {
    /** Not in the design or tickets. */
    keep: "No, go back",
  },
  /** Overstay alarms (GRD-163). Not in the design. */
  timers: {
    /** Not in the design or tickets: the body of the alarm notification. */
    alarmBody: "Check them out at the gate.",
    /** Not in the design or tickets: Android channel name. */
    channelName: "Overstay alarms",
  },
  /** Watchlist warning block (GRD-153). The design shows no watchlist UI. */
  watchlist: {
    title: "On the estate watchlist",
    turnAway: "Turn away",
    report: "Report",
    callResident: "Call resident",
    denyEntry: "Deny entry",
    residentSaysLetIn: "Resident says let in",
    /** Not in the design or tickets: after "Resident says let in". */
    letInRecorded: "Resident said to let them in",
  },
  /** 84 · Visitor without a pass (GuardWalkIn.dc.html) */
  walkIn: {
    title: "Walk-in visitor",
    /** "No pass · Gate 1" */
    subtitle: (gateName: string) => `No pass · ${gateName}`,
    whichHouse: "Which house?",
    /** Not in the design or tickets. */
    housePlaceholder: "House or flat number",
    /** "House 12 · Palm Estate" */
    unitLine: (unitLabel: string, estateName: string) =>
      estateName ? `${unitLabel} · ${estateName}` : unitLabel,
    noMatch: (searchText: string) =>
      `No house called “${searchText}”. Check the number with the visitor.`,
    accessPaused: "Access paused",
    /** Not in the design or tickets: under "Access paused". */
    accessPausedBody:
      "Visitors are paused for this house. Call the estate office.",
    /** Not in the design or tickets: clears the chosen house. */
    changeHouse: "Change house",
    /** Not in the design or tickets: throws the saved form away. Back keeps it. */
    clearForm: "Clear form",
    clearQuestion: "Clear this form?",
    clearConfirm: "Yes, clear it",
    visitorName: "Visitor’s name",
    hereFor: "Here for",
    purposes: {
      VISITOR: "Visitor",
      DELIVERY: "Delivery",
      ARTISAN: "Artisan",
      DRIVER: "Driver",
    },
    /** 89: "Artisan · walk-in" */
    purposeWalkIn: (purposeLabel: string) => `${purposeLabel} · walk-in`,
    photo: "Photo",
    photoSlot: "Visitor photo",
    takenAt: (time: string) => `Taken ${time}`,
    photoHint: "The resident sees this before deciding",
    retake: "Retake",
    /** Not in the design or tickets: the photo card before a photo exists. */
    takePhoto: "Take photo",
    /** Not in the design or tickets. */
    photoRequired: "This estate needs a photo of every walk-in visitor.",
    /** Not in the design or tickets: the ID chips. */
    idLabel: "ID shown",
    /** Not in the design or tickets. */
    idRequired: "This estate needs an ID for walk-in visitors.",
    /** Not in the design or tickets. */
    idTypes: {
      NIN_SLIP: "NIN slip",
      DRIVERS_LICENCE: "Driver’s licence",
      VOTERS_CARD: "Voter’s card",
    },
    /**
     * The design says "she"; the phone does not know, so the sentence is
     * written without a pronoun for the resident.
     */
    askInfo: (hostFirstName: string) =>
      `We ask ${hostFirstName} in the app first. If there’s no answer in 90 seconds, we call ${hostFirstName}.`,
    quietHoursInfo: (hostFirstName: string) =>
      `It’s quiet hours. We call ${hostFirstName} as well as asking in the app.`,
    offlineInfo: (hostFirstName: string) =>
      `No signal. The app can’t ask ${hostFirstName}. Call instead.`,
    /** Not in the design or tickets: the info line of "Let in and tell the resident". */
    directInfo: (hostFirstName: string) =>
      `This estate lets walk-in visitors in. ${hostFirstName} is told at once.`,
    askResident: "Ask the resident",
    callResident: "Call the resident",
    callOffice: "Call the estate office",
    letInAndTell: "Let in and tell the resident",
    /** Not in the design or tickets. */
    sendFailed: "The request couldn’t be sent. Try again.",
    /** Not in the design or tickets: the platform answered, the photo upload did not. */
    photoUploadFailed:
      "The photo couldn’t be uploaded. Try again, or take the photo again.",
    /** Not in the design or tickets. */
    nameInvalid: "Type the visitor’s name, 2 to 60 letters.",
    /** "Waiting for House 12" */
    waitingTitle: (unitLabel: string) => `Waiting for ${unitLabel}`,
    /** "Chinedu Eze · artisan" */
    waitingSubtitle: (visitorName: string, purposeLabel: string) =>
      `${visitorName} · ${purposeLabel.toLowerCase()}`,
    secondsLeft: "seconds left",
    /** "Asking Adaeze to let Chinedu in" */
    askingHeading: (hostFirstName: string, visitorFirstName: string) =>
      `Asking ${hostFirstName} to let ${visitorFirstName} in`,
    /** The design says "she"; written without a pronoun, as `askInfo`. */
    stagePush: (hostFirstName: string) =>
      `Push sent to ${hostFirstName}’s phone. If there’s no answer in 90 seconds we call ${hostFirstName}.`,
    stageCall: (hostFirstName: string) =>
      `No answer. Calling ${hostFirstName} now with an automated call.`,
    stageHousehold: (memberFirstName: string | null) =>
      memberFirstName === null
        ? "Still no answer. Asking the household by call and SMS."
        : `Still no answer. Asking ${memberFirstName} (household) by call and SMS.`,
    ladderPush: "App notification",
    ladderCall: (hostFirstName: string) => `Automated call to ${hostFirstName}`,
    ladderHousehold: (memberFirstName: string | null) =>
      memberFirstName === null
        ? "Household member"
        : `Household member ${memberFirstName}`,
    tryOther: "Not answering? Try someone else",
    cancelRequest: "Cancel request",
    cancelQuestion: "Cancel this request?",
    /** Not in the design or tickets: the answers of "Cancel this request?". */
    cancelConfirm: "Yes, cancel",
    /** "Adaeze said let Chinedu in" */
    approvedTitle: (approverFirstName: string, visitorFirstName: string) =>
      `${approverFirstName} said let ${visitorFirstName} in`,
    /** "Walk-in · artisan" */
    approvedLine: (purposeLabel: string) =>
      `Walk-in · ${purposeLabel.toLowerCase()}`,
    addPlate: "Add plate",
    checkIn: "Check in",
    /** Not in the design or tickets. */
    checkInFailed: "The check-in couldn’t be saved. Try again.",
    /** Not in the design or tickets: the request was withdrawn elsewhere. */
    requestCancelled: "This request was cancelled.",
    /** Not in the design or tickets: recording a call made with no signal. */
    callResultHeading: (hostFirstName: string) =>
      `What did ${hostFirstName} say?`,
  },
  /** 85 · Calling resident (GuardCalling.dc.html) */
  calling: {
    through: "Calling through Gatepass · number hidden",
    /** Not in the design or tickets: the office variant uses the dialler. */
    throughDialler: "Calling with this phone",
    /** "House 12 · ringing…" */
    ringing: (unitLabel: string | null) =>
      unitLabel === null ? "Ringing…" : `${unitLabel} · ringing…`,
    about: "About",
    /** "Tolu Adeyemi at Gate 1" */
    aboutValue: (visitorName: string, gateName: string) =>
      `${visitorName} at ${gateName}`,
    reason: "Reason",
    reasonNoPass: "Visitor without a pass",
    /** "Pass ended 6:00 pm" */
    reasonEnded: (time: string) => `Pass ended ${time}`,
    /** "Pass cancelled 1:05 pm" */
    reasonCancelled: (time: string) => `Pass cancelled ${time}`,
    /** Not in the design or tickets: the other reasons a verdict calls for. */
    reasonCheck: "Pass needs checking",
    /** Not in the design or tickets. */
    reasonEmergency: "Emergency alert",
    ifNoAnswer: "If no answer",
    /** "We try Chidi (household) next" */
    nextMember: (memberFirstName: string) =>
      `We try ${memberFirstName} (household) next`,
    /** Not in the design or tickets: nobody else in the household can approve. */
    nextOffice: "We try the estate office next",
    noAnswer: "No answer",
    approved: "Approved",
    saidNo: "Resident said no",
    unavailable: "Can’t place the call right now",
    tryAgain: "Try again",
    callOffice: "Call the estate office",
    /** "Palm Estate office" */
    officeName: (estateName: string) => `${estateName} office`,
    /** "Mr Bayo · security lead" */
    securityLead: (name: string | null) =>
      name === null ? "Security lead" : `${name} · security lead`,
    done: "Done",
    /** Not in the design or tickets: `WALKIN_ALREADY_DECIDED`. */
    alreadyDecided: "Someone in the house has already answered.",
  },
  /** 86 · No answer (GuardNoAnswer.dc.html) */
  noAnswer: {
    title: (unitLabel: string) => `No answer from ${unitLabel}`,
    body: (hostFirstName: string) =>
      `${hostFirstName} didn’t answer the request or the call. Try someone else in the house before deciding.`,
    household: "Household",
    /** "Husband · can approve visitors" */
    canApprove: (relationship: string) =>
      `${relationship} · can approve visitors`,
    /** "Staff · can’t approve visitors" */
    cannotApprove: (relationship: string) =>
      `${relationship} · can’t approve visitors`,
    /** Not in the design or tickets: a house with nobody else on the phone. */
    nobodyElse: "Nobody else is listed for this house",
    stillNobody: "Still nobody?",
    callOffice: "Call the estate office",
    askToWait: "Ask the visitor to wait",
    askToWaitDetail: "We’ll keep trying for 5 minutes",
    turnAway: "Turn visitor away",
  },
  /** 87 · Visitor turned away (GuardWalkInDeclined.dc.html) */
  walkInDeclined: {
    title: "Visitor turned away",
    bodyDeclined: (unitLabel: string, visitorFirstName: string) =>
      `${unitLabel} said no, so ${visitorFirstName} wasn’t let in. The resident and the estate log both have a record.`,
    bodyNoAnswer: (unitLabel: string, visitorFirstName: string) =>
      `Nobody at ${unitLabel} answered, so ${visitorFirstName} wasn’t let in. The resident and the estate log both have a record.`,
    /** Not in the design or tickets: turned away for another reason. */
    bodyOther: (visitorFirstName: string) =>
      `${visitorFirstName} wasn’t let in. The estate log has a record.`,
    visitor: "Visitor",
    house: "House",
    /** "House 12 · Adaeze Obi" */
    houseValue: (unitLabel: string, hostName: string | null) =>
      hostName ? `${unitLabel} · ${hostName}` : unitLabel,
    decided: "Decided",
    /** "Resident declined · 6:44 pm" */
    decidedDeclined: (time: string) => `Resident declined · ${time}`,
    decidedNoAnswer: (time: string) => `No answer · ${time}`,
    /** Not in the design or tickets. */
    decidedWatchlist: (time: string) => `On the watchlist · ${time}`,
    /** Not in the design or tickets. */
    decidedOther: (time: string) => `Turned away · ${time}`,
    photo: "Photo",
    photoKept: "Kept 30 days, then deleted",
    nextVisitor: "Next visitor",
    reportProblem: "Report a problem",
  },
  /** 90 · Report incident (GuardIncident.dc.html) */
  incident: {
    title: "Report incident",
    whatHappened: "What happened?",
    types: {
      REFUSED_ID: "Refused ID",
      FORCED_ENTRY: "Forced entry",
      SUSPICIOUS: "Suspicious",
      FIGHT_THREAT: "Fight / threat",
      DAMAGE: "Damage",
      OTHER: "Other",
    },
    whoInvolved: "Who is involved",
    describeInvolved: "Describe who is involved",
    photo: "Photo",
    voiceNote: "Voice note",
    /** Not in the design or tickets: the label of the text box. */
    description: "What happened, in your words",
    send: "Send to estate office",
    /** Not in the design or tickets. */
    saveFailed: "The report couldn’t be saved. Try again.",
    /** "Delivery rider · no pass · House 7" */
    involvedNoPass: (purposeLabel: string, unitLabel: string) =>
      `${purposeLabel} · no pass · ${unitLabel}`,
    /** Not in the design or tickets: prefill from the on-site list or a verdict. */
    involvedVisit: (
      visitorName: string,
      typeLabel: string,
      unitLabel: string,
    ) => `${visitorName} · ${typeLabel.toLowerCase()} · ${unitLabel}`,
    /** Not in the design or tickets: the recorder (GRD-165). */
    recorder: {
      title: "Voice note",
      hold: "Hold to record",
      recording: "Recording… let go to stop",
      limit: "Up to 60 seconds",
      play: "Play",
      stop: "Stop",
      remove: "Delete",
      use: "Use voice note",
      permissionDenied:
        "The microphone is off for this app. You can still send the report.",
      failed: "The voice note couldn’t be recorded.",
      /** "0:12" recorded */
      added: (duration: string) => `Voice note · ${duration}`,
    },
  },
  /** 91 · Incident sent (IncidentSent.dc.html) */
  incidentSent: {
    title: "Incident sent",
    body: "The estate manager and security lead were alerted. Keep the person at the gate if it is safe.",
    savedTitle: "Incident saved",
    savedBody:
      "No signal. It will go to the estate office as soon as signal returns. Call the estate office if it can’t wait.",
    caseLabel: "Case",
    caseWaiting: "Number comes after upload",
    type: "Type",
    time: "Time",
    /** "2:31 pm · Gate 1" */
    timeValue: (time: string, gateName: string) =>
      gateName ? `${time} · ${gateName}` : time,
    backToGate: "Back to gate",
  },
  /** 92 · Emergency (GuardSOS.dc.html) */
  sos: {
    title: "Emergency alert",
    body: (gateName: string) =>
      `Alerts every guard on duty, the security lead and the estate manager, with your location at ${gateName}.`,
    typeLabel: "Type of emergency",
    types: {
      SECURITY_THREAT: "Security threat",
      FIRE: "Fire",
      MEDICAL: "Medical",
      OTHER: "Something else",
    },
    holdToSend: "Hold to send",
    twoSeconds: "2 seconds",
    holdLabel: "Hold for 2 seconds to send alert",
    police: "Police: 112",
    fire: "Fire: 112",
    /** "Estate office: 0700 PALM EST" */
    office: (officePhone: string) => `Estate office: ${officePhone}`,
    /** Not in the design or tickets. */
    saveFailed: "The alert couldn’t be sent from this phone. Call 112.",
  },
  /** 93 · Alert sent (GuardSOSSent.dc.html) */
  sosSent: {
    title: "Help is on the way",
    /** "Your alert reached 6 people. Stay where it’s safe and keep this phone with you." */
    body: (reachedCount: number) =>
      `Your alert reached ${plural(reachedCount, "person", "people")}. Stay where it’s safe and keep this phone with you.`,
    sending: "Sending your alert…",
    smsTitle: "Alert sent by text message",
    smsBody: "No internet. A text went to the estate office. Call if you can.",
    failedTitle: "Couldn’t send. Call now.",
    /** Not in the design or tickets: under "Couldn’t send. Call now." */
    failedBody: "This phone keeps trying to send the alert while you call.",
    callOffice: "Call estate office",
    call112: "Call 112",
    seen: "Seen",
    delivered: "Delivered",
    /** Not in the design or tickets: a recipient the alert has not reached yet. */
    notDelivered: "Sending…",
    /** "Seen · on the way" */
    seenOnTheWay: "Seen · on the way",
    /** Not in the design or tickets. */
    seenArrived: "Seen · at the gate",
    /** "Mr Bayo · security lead" */
    recipient: (name: string, role: string) =>
      role && role.toLowerCase() !== name.toLowerCase()
        ? `${name} · ${role.toLowerCase()}`
        : name,
    callSecurityLead: "Call security lead",
    cancel: "I’m safe now · cancel alert",
    /** Not in the design or tickets: the question before cancelling. */
    cancelQuestion: "Cancel the alert?",
    /** Not in the design or tickets. */
    cancelBody: "Everyone who was alerted is told you are safe.",
    /** Not in the design or tickets. */
    cancelConfirm: "Yes, I’m safe",
    closedByEstate: "The estate closed this alert.",
  },
  /** SosIncoming · not designed; the receiver of 93 (GRD-170) */
  sosIncoming: {
    /** "Emergency at Gate 1" */
    title: (gateName: string) => `Emergency at ${gateName}`,
    /** Not in the design or tickets: when the message names no gate. */
    anotherGate: "another gate",
    /** "Security threat · raised by Musa" */
    detail: (typeLabel: string, raisedByFirstName: string | null) =>
      raisedByFirstName === null
        ? typeLabel
        : `${typeLabel} · raised by ${raisedByFirstName}`,
    onTheWay: "On the way",
    seen: "Seen",
    /** "Alert cancelled — Musa is safe" */
    cancelled: (raisedByFirstName: string | null) =>
      raisedByFirstName === null
        ? "Alert cancelled"
        : `Alert cancelled — ${raisedByFirstName} is safe`,
    closedByEstate: "The estate closed this alert.",
    /** Not in the design or tickets: after "On the way". */
    onTheWaySent: "They know you are on the way",
    /** Not in the design or tickets: Android channel name. */
    channelName: "Emergency alerts",
  },
  /** 97 · Change PIN (GuardChangePin.dc.html) */
  changePin: {
    title: "Change shift PIN",
    stepCurrent: "Step 1 of 2 · Enter your current PIN.",
    stepNew:
      "Step 2 of 2 · Choose a new 4-digit PIN. Avoid 1234, 0000 or your birth year.",
    confirm: "Type it again to confirm",
    save: "Save new PIN",
    changed: "PIN changed",
    offline: "Connect to change your PIN.",
    /** Not in the design or tickets. */
    wrongCurrent: (triesLeft: number) =>
      `That PIN isn’t right. ${plural(triesLeft, "try", "tries")} left.`,
    mismatch: "Those PINs didn’t match. Try again.",
    /** Not in the design or tickets. */
    sameAsCurrent: "Choose a PIN that is different from your current one.",
    /** The design sentence, shown as the error for `PIN_WEAK`. */
    weak: "Avoid 1234, 0000 or your birth year.",
  },

  /** 88 · On site and check-out (GuardOnSite.dc.html) */
  onSite: {
    title: "On site",
    /** "Synced 2:20 pm" */
    synced: (time: string) => `Synced ${time}`,
    offline: (time: string | null) =>
      time === null ? "Offline" : `Offline · synced ${time}`,
    syncing: "Syncing…",
    insideNow: "Inside now",
    shiftEntries: "Shift entries",
    denied: "Denied",
    search: "Search name, house or plate",
    /** "Guest · House 12 · in 2:14 pm" (+ " · LND 482 KJ") */
    visitLine: (
      typeLabel: string,
      unitLabel: string,
      time: string,
      plate: string | null,
    ) =>
      `${typeLabel} · ${unitLabel} · in ${time}${plate === null ? "" : ` · ${plate}`}`,
    /** "Efe O. + 2" */
    nameWithOthers: (visitorName: string, others: number) =>
      others > 0 ? `${visitorName} + ${others}` : visitorName,
    out: "Out",
    /** Screen-reader text of "Out". */
    outLabel: (visitorName: string) => `Check ${visitorName} out`,
    checkedOut: "Checked out",
    undo: "Undo",
    overstayed: (visitorName: string, duration: string) =>
      `${visitorName} overstayed by ${duration}`,
    checkOut: "Check out",
    reportIncident: "Report incident",
    handOver: "Hand over shift",
    empty: "Nobody is inside right now",
    noMatch: (searchText: string) => `Nobody inside matches “${searchText}”`,
  },

  /** 89 · Check out (GuardCheckOut.dc.html) */
  checkOut: {
    title: "Check out",
    overstayed: "Overstayed",
    cameIn: "Came in",
    allowedUntil: "Allowed until",
    timeOnSite: "Time on site",
    leftBy: "Left by",
    /** "Gate 1 · now" */
    leftByValue: (gateName: string) => `${gateName} · now`,
    /** "Stayed 2 h 48 min longer than approved. House 7 will see this on their visit log." */
    overstayBox: (duration: string, unitLabel: string) =>
      `Stayed ${duration} longer than approved. ${unitLabel} will see this on their visit log.`,
    beforeTheyGo: "Before they go",
    returnId: "Return ID card",
    /** "Held at the gate since 2:17 pm" */
    heldSince: (time: string) => `Held at the gate since ${time}`,
    returned: "Returned",
    checkVehicle: "Check vehicle",
    /** "Plate KJA 904 LT · nothing to declare" */
    vehicleDetail: (plate: string) => `Plate ${plate} · nothing to declare`,
    done: "Done",
    tapWhenDone: "Tap when done",
    /** "Confirm check-out · 7:05 pm" */
    confirm: (time: string) => `Confirm check-out · ${time}`,
    /** Not in the design or tickets: the visit already left. */
    alreadyOut: "This visitor has already been checked out.",
  },

  /** 94 · Offline sync (GuardSync.dc.html) */
  sync: {
    offlineTitle: "Offline mode",
    noSignal: "No signal",
    onlineTitle: "Sync",
    upToDate: "Up to date",
    syncing: "Syncing…",
    checkClock: "Check clock",
    passListTitle: "Pass list on this phone",
    validPasses: (passCount: number) =>
      passCount === 1 ? "valid pass" : "valid passes",
    /** "Last full sync 1:52 pm · signed codes still verify offline" */
    lastFullSync: (time: string | null) =>
      time === null
        ? "Not synced yet · signed codes still verify offline"
        : `Last full sync ${time} · signed codes still verify offline`,
    lastSynced: (time: string | null) =>
      time === null ? "Not synced yet" : `Last synced ${time}`,
    waitingToUpload: "Waiting to upload",
    everythingUploaded: "Everything is uploaded",
    offlineNote:
      "These upload on their own when signal returns. Cancelled passes can't reach this phone until then, so call the host if unsure.",
    trySyncNow: "Try sync now",
    syncNow: "Sync now",
    notAccepted: "Not accepted · tell the estate office",
    /** "This phone’s clock is wrong by 7 minutes. Tell the estate office." */
    clockWrong: (minutes: number) =>
      `This phone’s clock is wrong by ${plural(minutes, "minute", "minutes")}. Tell the estate office.`,
    /** The platform flagged the clock; the difference is small or unknown. Not in the design. */
    clockDoubt: "This phone’s clock may be wrong. Tell the estate office.",
    /** Not in the design or tickets. */
    stillOffline: "Still no signal. Entries are saved on this phone.",
    /** Not in the design or tickets. */
    syncFailed: "Sync didn’t finish. It will try again on its own.",
  },

  /** 95 · Menu (GuardMenu.dc.html) */
  menu: {
    title: "Menu",
    /** "Guard · Palm Estate security" */
    role: (estateName: string) => `Guard · ${estateName} security`,
    onDuty: "On duty",
    /** "Gate 1 · Day shift" */
    shiftTitle: (gateName: string, templateName: string | null) =>
      templateName === null ? gateName : `${gateName} · ${templateName}`,
    /** "4 h 08 min left" */
    timeLeft: (hours: number, minutes: number) =>
      hours > 0
        ? `${hours} h ${String(minutes).padStart(2, "0")} min left`
        : `${minutes} min left`,
    /** "25 min over" */
    timeOver: (duration: string) => `${duration} over`,
    /** Not in the design: a guard who is not rostered today. */
    notRostered: "Not rostered today",
    entries: "Entries",
    insideNow: "Inside now",
    denied: "Denied",
    thisGate: "This gate",
    shiftLog: "Shift log",
    shiftLogDetail: "Everything that happened at this gate today",
    onSiteNow: "On site now",
    visitorsInside: (insideCount: number) =>
      `${plural(insideCount, "visitor", "visitors")} inside`,
    sync: "Sync",
    lastSynced: (time: string | null) =>
      time === null ? "Not synced yet" : `Last synced ${time}`,
    upToDate: "Up to date",
    /** "Offline · 4 waiting" */
    offlineWaiting: (pendingCount: number) =>
      pendingCount > 0 ? `Offline · ${pendingCount} waiting` : "Offline",
    syncing: "Syncing…",
    // Proposed copy: artboard 95 has no row for the haptic switch (GRD-107).
    vibrateOnResult: "Vibrate on result",
    // Proposed copy
    vibrateOnResultDetail: "A buzz for Allow, Check and Deny",
    // Proposed copy
    vibrateOn: "On",
    // Proposed copy
    vibrateOff: "Off",
    you: "You",
    changePin: "Change shift PIN",
    /** Not in the design: shown until the guard list has synced `pin_set_at`. */
    changePinDetail: "Pick a new 4-digit PIN",
    /**
     * "Last changed 3 weeks ago". Only the weeks form is drawn; the other
     * ages follow its wording.
     */
    pinLastChanged: (daysAgo: number) => {
      if (daysAgo <= 0) {
        return "Last changed today";
      }
      if (daysAgo === 1) {
        return "Last changed yesterday";
      }
      if (daysAgo < 14) {
        return `Last changed ${daysAgo} days ago`;
      }
      if (daysAgo < 60) {
        return `Last changed ${Math.floor(daysAgo / 7)} weeks ago`;
      }
      if (daysAgo < 730) {
        return `Last changed ${Math.floor(daysAgo / 30)} months ago`;
      }
      return `Last changed ${Math.floor(daysAgo / 365)} years ago`;
    },
    callOffice: "Call estate office",
    emergency: "Emergency alert",
    emergencyDetail: "Alerts all guards and the estate office",
    endShift: "End shift and hand over",
  },

  /** 96 · Shift log (GuardShiftLog.dc.html) */
  shiftLog: {
    title: "Shift log",
    today: "Today",
    filterLabel: "Show",
    all: "All",
    filterIn: "In",
    filterOut: "Out",
    denied: "Denied",
    incidents: "Incidents",
    night: "Night",
    /** "Checked in · Kemi Bello" */
    checkedIn: (visitorName: string) => `Checked in · ${visitorName}`,
    /** "Guest pass · House 12" */
    passDetail: (typeLabel: string, unitLabel: string) =>
      `${typeLabel} pass · ${unitLabel}`,
    checkedOut: (visitorName: string) => `Checked out · ${visitorName}`,
    /** "House 7 · 48 min on site" */
    checkedOutDetail: (unitLabel: string, duration: string) =>
      `${unitLabel} · ${duration} on site`,
    turnedAway: (visitorName: string) => `Turned away · ${visitorName}`,
    /** "Turned away · code 482 913" */
    turnedAwayCode: (formattedCode: string) =>
      `Turned away · code ${formattedCode}`,
    /** Not in the design: a pass the phone could not read. */
    turnedAwayUnknown: "Turned away · unknown pass",
    shiftStarted: (guardFirstName: string) =>
      `Shift started · ${guardFirstName}`,
    /** "Gate 1 · handover from Bayo" */
    shiftStartedDetail: (gateName: string, fromGuard: string | null) =>
      fromGuard === null
        ? gateName
        : `${gateName} · handover from ${fromGuard}`,
    /** Not in the design or tickets. */
    shiftEnded: (guardFirstName: string) => `Shift ended · ${guardFirstName}`,
    /** "Walk-in approved · Chinedu Eze" */
    walkInApproved: (visitorName: string) =>
      `Walk-in approved · ${visitorName}`,
    /** "House 7 · approved by Adaeze" */
    walkInApprovedDetail: (
      unitLabel: string,
      approverFirstName: string | null,
    ) =>
      approverFirstName === null
        ? unitLabel
        : `${unitLabel} · approved by ${approverFirstName}`,
    /** "House 12 declined · walk-in" */
    walkInTurnedAwayDetail: (unitLabel: string, denyReason: string) => {
      switch (denyReason) {
        case "RESIDENT_DECLINED":
          return `${unitLabel} declined · walk-in`;
        case "NO_ANSWER":
          // Not in the design or tickets.
          return `${unitLabel} didn’t answer · walk-in`;
        case "WATCHLIST_STOP":
          // Not in the design or tickets.
          return `${unitLabel} · on the watchlist · walk-in`;
        default:
          // Not in the design or tickets.
          return `${unitLabel} · turned away · walk-in`;
      }
    },
    /** "Incident · refused ID" */
    incident: (typeLabel: string) => `Incident · ${typeLabel.toLowerCase()}`,
    /** "INC-0412 · sent to estate office" */
    incidentDetail: (reference: string) =>
      `${reference} · sent to estate office`,
    /** Not in the design or tickets: the detail until the report uploads. */
    incidentWaiting: "Waiting to go to the estate office",
    /** Not in the design or tickets. */
    sos: (typeLabel: string) => `Emergency alert · ${typeLabel.toLowerCase()}`,
    postRevocationTitle: "Entry after cancellation",
    postRevocationDetail: "sent to estate office",
    empty: "Nothing here yet today",
    /** Screen-reader text of the small clock. */
    waitingToUpload: "Waiting to upload",
    notAccepted: "Not accepted · tell the estate office",
    /** Detail lines of a denial, by reason. Not in the design. */
    denyReason: {
      REVOKED: "Pass cancelled",
      EXPIRED: "Pass expired",
      NOT_YET_VALID: "Too early",
      UNKNOWN_CODE: "Unknown code",
      ACCESS_PAUSED: "Visitors paused for the house",
      PASS_PAUSED: "Pass paused",
      ALREADY_USED: "Pass already used",
      LIMIT_REACHED: "Event full",
      OUTSIDE_SCHEDULE: "Outside staff hours",
      WATCHLIST_STOP: "On the watchlist",
      REFUSED_ID: "Refused ID",
      RESIDENT_DECLINED: "Resident declined",
      NO_ANSWER: "No answer",
      OTHER: "Turned away at the gate",
    },
  },

  /** 98 · Hand over shift (GuardHandover.dc.html) */
  handover: {
    title: "Hand over shift",
    /** "Your shift · 7:00 am – 7:05 pm" */
    yourShift: (timeRange: string) => `Your shift · ${timeRange}`,
    checkedIn: "Checked in",
    checkedOut: "Checked out",
    turnedAway: "Turned away",
    incidents: "Incidents",
    stillInside: (insideCount: number) =>
      `${plural(insideCount, "visitor", "visitors")} still inside`,
    passedOn: "Passed to the next guard automatically",
    allUploaded: "All entries uploaded",
    synced: (time: string | null) =>
      time === null ? "Not synced yet" : `Synced ${time}`,
    done: "Done",
    waitingToUpload: (pendingCount: number) =>
      `${plural(pendingCount, "entry", "entries")} waiting to upload`,
    willUpload: "They will upload when signal returns",
    waiting: "Waiting",
    trySyncNow: "Try sync now",
    noteLabel: "Note for the next guard (optional)",
    nextGuard: "Next guard",
    /** "Night shift · 7:00 pm – 7:00 am" */
    nextShift: (templateName: string | null, timeRange: string) =>
      templateName === null ? timeRange : `${templateName} · ${timeRange}`,
    arrived: "Arrived",
    notHereYet: "Not here yet",
    noOneNext: "No one is rostered next",
    officeTold: "The estate office has been told",
    endMyShift: "End my shift",
    /** "Bayo hasn’t arrived. End your shift anyway?" */
    confirmNotArrived: (guardFirstName: string) =>
      `${guardFirstName} hasn’t arrived. End your shift anyway?`,
    /** Not in the design or tickets: buttons of the confirmation. */
    confirmEnd: "End shift",
    confirmStay: "Stay on shift",
  },

  /** 99 · Shift ended (GuardShiftEnded.dc.html) */
  shiftEnded: {
    title: "Shift ended, thank you",
    /** "Bayo has your note and the list of 5 visitors inside. Your shift report went to the estate office." */
    body: (
      nextGuardFirstName: string | null,
      hasNote: boolean,
      insideCount: number,
      isReportSent: boolean,
    ) => {
      const visitorList = `the list of ${plural(insideCount, "visitor", "visitors")} inside`;
      const who = nextGuardFirstName ?? "The next guard";
      const handedOver = hasNote
        ? `${who} has your note and ${visitorList}.`
        : `${who} has ${visitorList}.`;
      return `${handedOver} ${
        isReportSent
          ? "Your shift report went to the estate office."
          : "Your shift report will go to the estate office when signal returns."
      }`;
    },
    shift: "Shift",
    /** "7:00 am – 7:05 pm · 12 h 5 min" */
    shiftValue: (timeRange: string, duration: string) =>
      `${timeRange} · ${duration}`,
    entries: "Entries",
    /** "31 in · 26 out" */
    entriesValue: (entries: number, exits: number) =>
      `${entries} in · ${exits} out`,
    turnedAway: "Turned away",
    nextShift: "Next shift",
    /** "Tomorrow · 7:00 am" */
    nextShiftValue: (day: string, time: string) => `${day} · ${time}`,
    notRostered: "Not rostered yet",
    tomorrow: "Tomorrow",
    backToSignIn: "Back to sign-in",
  },
} as const;
