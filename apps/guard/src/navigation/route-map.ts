/**
 * Guard app navigation map, transcribed from
 * docs/02-guard-app/ARCHITECTURE.md sections 5.1, 5.2 and 5.3.
 */
import type {
  DesignNavigatorDefinition,
  DesignRouteDefinition,
  DesignRouteName,
  UnregisteredExitTargets,
} from "@gatepass/mobile-shell";

export const guardNavigators = [
  { name: "Root", type: "stack", parent: null },
  { name: "SetupStack", type: "stack", parent: "Root" },
  { name: "SignInStack", type: "stack", parent: "Root" },
  { name: "ShiftStack", type: "stack", parent: "Root" },
] as const satisfies readonly DesignNavigatorDefinition[];

export const guardRoutes = [
  {
    name: "GuardActivate",
    navigator: "SetupStack",
    // "Set up a new phone" on 70 opens it on a phone that is already linked.
    alsoRegisteredIn: ["SignInStack"],
    kind: "screen",
    featureFolder: "setup",
    designScreens: [
      {
        screenNumber: 67,
        title: "Set up gate phone",
        designFile: "GuardActivate.dc.html",
      },
    ],
    exits: [
      {
        label: "Link this phone",
        target: "FirstSync",
        note: "then the setup code step or 70, once the guard list is on the phone",
      },
    ],
  },
  {
    name: "GuardSetupCode",
    navigator: "SetupStack",
    // A guard row on 70 opens it when that guard has no PIN yet.
    alsoRegisteredIn: ["SignInStack"],
    kind: "screen",
    featureFolder: "setup",
    designScreens: [],
    notDesignedNote:
      "Built from the 67 · Set up gate phone (GuardActivate.dc.html) field pattern. Purpose: enter CHK-4821.",
    exits: [
      {
        label: "Valid CHK- code",
        target: "GuardWelcome",
        note: "valid CHK- code entered",
      },
    ],
  },
  {
    name: "FirstSync",
    navigator: "SetupStack",
    kind: "screen",
    featureFolder: "setup",
    designScreens: [],
    notDesignedNote:
      'Built from the 69 · Ready (GuardPinSet.dc.html) layout. Purpose: "Getting the pass list…".',
    exits: [
      {
        label: "First sync done",
        target: "GuardSetupCode",
        note: "a guard has no PIN",
      },
      {
        label: "First sync done",
        target: "GuardLogin",
        note: "guards already have PINs",
      },
    ],
  },
  {
    name: "GuardWelcome",
    navigator: "SetupStack",
    alsoRegisteredIn: ["SignInStack"],
    kind: "screen",
    featureFolder: "setup",
    designScreens: [
      {
        screenNumber: 68,
        title: "Welcome",
        designFile: "GuardWelcome.dc.html",
      },
    ],
    exits: [{ label: "Save PIN", target: "GuardPinSet", note: "no back" }],
  },
  {
    name: "GuardPinSet",
    navigator: "SetupStack",
    alsoRegisteredIn: ["SignInStack"],
    kind: "screen",
    featureFolder: "setup",
    designScreens: [
      { screenNumber: 69, title: "Ready", designFile: "GuardPinSet.dc.html" },
    ],
    exits: [{ label: "Go to sign-in", target: "GuardLogin" }],
  },
  {
    name: "GuardLogin",
    navigator: "SignInStack",
    kind: "screen",
    featureFolder: "signin",
    designScreens: [
      {
        screenNumber: 70,
        title: "Shift sign-in",
        designFile: "GuardLogin.dc.html",
      },
    ],
    exits: [
      {
        label: "Guard row",
        target: "GuardLoginPin",
        note: "guard has a PIN and no lock is running",
      },
      { label: "Guard row", target: "GuardSetupCode", note: "PIN not set" },
      { label: "Guard row", target: "GuardLocked", note: "during a lock" },
      { label: "Show all 14 guards", target: null, note: "in place" },
      { label: "Set up a new phone", target: "GuardActivate" },
    ],
  },
  {
    name: "GuardLoginPin",
    navigator: "SignInStack",
    kind: "screen",
    featureFolder: "signin",
    designScreens: [
      {
        screenNumber: 71,
        title: "Enter PIN",
        designFile: "GuardLoginPin.dc.html",
      },
    ],
    exits: [
      { label: "Start shift", target: "GuardShiftStart", note: "correct PIN" },
      { label: "Not Musa?", target: "GuardLogin", note: "same as back" },
      { label: "Third wrong PIN", target: "GuardLocked" },
      {
        label: "Forgot PIN · 2 tries left",
        target: "GuardPinReset",
        note: "opens the sheet",
      },
    ],
  },
  {
    name: "GuardPinReset",
    navigator: "SignInStack",
    kind: "sheet",
    featureFolder: "signin",
    designScreens: [],
    notDesignedNote:
      "Built from the 67 · Set up gate phone (GuardActivate.dc.html) field pattern in a sheet. Purpose: enter RST-9034.",
    exits: [
      {
        label: "Valid RST- code",
        target: "GuardWelcome",
        note: "valid RST- code entered",
      },
    ],
  },
  {
    name: "GuardLocked",
    navigator: "SignInStack",
    kind: "screen",
    featureFolder: "signin",
    designScreens: [
      {
        screenNumber: 72,
        title: "Device locked",
        designFile: "GuardLocked.dc.html",
      },
    ],
    exits: [
      { label: "Call estate office", target: null, note: "system dialler" },
      { label: "Back to sign-in", target: "GuardLogin" },
      { label: "Countdown end", target: "GuardLogin" },
    ],
  },
  {
    name: "GuardShiftStart",
    navigator: "SignInStack",
    kind: "screen",
    featureFolder: "signin",
    designScreens: [
      {
        screenNumber: 73,
        title: "Start shift",
        designFile: "GuardShiftStart.dc.html",
      },
    ],
    exits: [
      { label: "Begin shift", target: "GuardScan", note: "stack switch" },
      { label: "Call the office", target: "GuardCalling" },
      {
        label: "3 visitors still inside",
        target: "GuardOnSite",
        note: "read-only before the shift starts",
      },
    ],
  },
  {
    name: "GuardScan",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "scan",
    designScreens: [
      {
        screenNumber: 74,
        title: "Scan or enter code",
        designFile: "GuardScan.dc.html",
      },
    ],
    exits: [
      {
        label: "Scan or verify code",
        target: "GuardResult",
        note: "valid guest pass",
      },
      {
        label: "Scan or verify code",
        target: "GuardCheck",
        note: "early arrival and the other Check outcomes of GRD-FR-034",
      },
      {
        label: "Scan or verify code",
        target: "GuardDeny",
        note: "cancelled pass scanned; used, paused, access paused, ended",
      },
      {
        label: "Scan or verify code",
        target: "GuardDelivery",
        note: "valid delivery pass",
      },
      {
        label: "Scan or verify code",
        target: "GuardStaffResult",
        note: "valid staff pass",
      },
      {
        label: "Scan or verify code",
        target: "GuardEvent",
        note: "valid event pass with places left",
      },
      {
        label: "Scan or verify code",
        target: "GuardExpired",
        note: "ended pass; staff outside schedule",
      },
      {
        label: "Scan or verify code",
        target: "GuardInvalid",
        note: "cancelled code typed; unknown code; other estate; watchlist stop",
      },
      { label: "SOS", target: "GuardSOS" },
      { label: "Menu", target: "GuardMenu" },
      { label: "Sync chip", target: "GuardSync" },
      { label: "No pass", target: "GuardWalkIn" },
      { label: "On site", target: "GuardOnSite" },
    ],
  },
  {
    name: "GuardResult",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "verdict",
    designScreens: [
      {
        screenNumber: 75,
        title: "Pass valid",
        designFile: "GuardResult.dc.html",
      },
    ],
    exits: [
      { label: "Check in", target: null, note: "done state, in place" },
      {
        label: "Next visitor",
        target: "GuardScan",
        note: "from the done state",
      },
      { label: "Check in", target: "GuardCheckedIn", note: "walk-in" },
      { label: "Add photo", target: "CaptureSheet" },
      { label: "Add plate", target: "PlateSheet" },
    ],
  },
  {
    name: "GuardCheck",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "verdict",
    designScreens: [
      { screenNumber: 76, title: "Check ID", designFile: "GuardCheck.dc.html" },
    ],
    exits: [
      {
        label: "Ask host to allow now",
        target: null,
        note: "waiting, then done state, in place",
      },
      {
        label: "Check in",
        target: "GuardCheckedIn",
        note: "from the done state",
      },
      {
        label: "Next visitor",
        target: "GuardScan",
        note: "from the done state",
      },
      { label: "Deny entry", target: "GuardScan" },
      { label: "Call host", target: "GuardCalling" },
    ],
  },
  {
    name: "GuardDeny",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "verdict",
    designScreens: [
      {
        screenNumber: 77,
        title: "Entry denied",
        designFile: "GuardDeny.dc.html",
      },
    ],
    exits: [
      { label: "Log denial", target: null, note: "done state, in place" },
      {
        label: "Next visitor",
        target: "GuardScan",
        note: "from the done state",
      },
      { label: "Call host instead", target: "GuardCalling" },
    ],
  },
  {
    name: "GuardDelivery",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "verdict",
    designScreens: [
      {
        screenNumber: 78,
        title: "Delivery pass",
        designFile: "GuardDelivery.dc.html",
      },
    ],
    exits: [
      { label: "Check in · timer 15 min", target: "GuardCheckedIn" },
      { label: "Hold ID", target: null, note: "toggle in place" },
      { label: "Plate", target: "PlateSheet" },
    ],
  },
  {
    name: "GuardStaffResult",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "verdict",
    designScreens: [
      {
        screenNumber: 79,
        title: "Staff pass",
        designFile: "GuardStaffResult.dc.html",
      },
    ],
    exits: [{ label: "Check in", target: "GuardCheckedIn" }],
  },
  {
    name: "GuardEvent",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "verdict",
    designScreens: [
      {
        screenNumber: 80,
        title: "Event pass",
        designFile: "GuardEvent.dc.html",
      },
    ],
    exits: [
      { label: "Let 3 in · 20 of 25", target: "GuardCheckedIn" },
      { label: "Stepper", target: null, note: "in place" },
    ],
  },
  {
    name: "GuardExpired",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "verdict",
    designScreens: [
      {
        screenNumber: 81,
        title: "Pass expired",
        designFile: "GuardExpired.dc.html",
      },
    ],
    exits: [
      { label: "Ask Adaeze to extend", target: "GuardCalling" },
      { label: "Treat as no pass", target: "GuardWalkIn", note: "prefilled" },
    ],
  },
  {
    name: "GuardInvalid",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "verdict",
    designScreens: [
      {
        screenNumber: 82,
        title: "Pass not valid",
        designFile: "GuardInvalid.dc.html",
      },
    ],
    exits: [
      { label: "Call resident", target: "GuardCalling" },
      { label: "Report", target: "GuardIncident" },
      { label: "Turn away", target: "GuardScan" },
    ],
  },
  {
    name: "GuardCheckedIn",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "verdict",
    designScreens: [
      {
        screenNumber: 83,
        title: "Checked in",
        designFile: "GuardCheckedIn.dc.html",
      },
    ],
    exits: [
      { label: "Next visitor", target: "GuardScan" },
      { label: "See who is on site", target: "GuardOnSite" },
    ],
  },
  {
    name: "GuardWalkIn",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "walkin",
    designScreens: [
      {
        screenNumber: 84,
        title: "Visitor without a pass",
        designFile: "GuardWalkIn.dc.html",
      },
    ],
    parameters: "params mode: form | waiting",
    exits: [
      { label: "Ask the resident", target: null, note: "waiting, in place" },
      {
        label: "Resident approves",
        target: "GuardResult",
        note: "approval while waiting",
      },
      {
        label: "Resident declines",
        target: "GuardWalkInDeclined",
        note: "decline while waiting",
      },
      { label: "Not answering? Try someone else", target: "GuardNoAnswer" },
      { label: "Request expiry", target: "GuardNoAnswer" },
      { label: "Call the resident", target: "GuardCalling" },
    ],
  },
  {
    name: "GuardCalling",
    navigator: "ShiftStack",
    alsoRegisteredIn: ["SignInStack"],
    kind: "screen",
    featureFolder: "walkin",
    designScreens: [
      {
        screenNumber: 85,
        title: "Calling resident",
        designFile: "GuardCalling.dc.html",
      },
    ],
    parameters: "params target, context",
    exits: [
      { label: "Approved", target: "GuardCheckedIn" },
      { label: "No answer", target: "GuardNoAnswer" },
      { label: "Resident said no", target: "GuardWalkInDeclined" },
      {
        label: "Done",
        target: "GuardShiftStart",
        note: "office/lead variant, previous screen: opened from Call the office on 73",
      },
      {
        label: "Done",
        target: "GuardNoAnswer",
        note: "office/lead variant, previous screen: opened from Call the estate office on 86",
      },
      {
        label: "Done",
        target: "GuardSOSSent",
        note: "office/lead variant, previous screen: opened from Call security lead on 93",
      },
      {
        label: "Done",
        target: "GuardMenu",
        note: "office/lead variant, previous screen: opened from Call estate office on 95",
      },
    ],
  },
  {
    name: "GuardNoAnswer",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "walkin",
    designScreens: [
      {
        screenNumber: 86,
        title: "No answer",
        designFile: "GuardNoAnswer.dc.html",
      },
    ],
    exits: [
      { label: "Household member", target: "GuardCalling" },
      { label: "Call the estate office", target: "GuardCalling" },
      {
        label: "Ask the visitor to wait",
        target: "GuardWalkIn",
        note: "waiting",
      },
      { label: "Turn visitor away", target: "GuardWalkInDeclined" },
    ],
  },
  {
    name: "GuardWalkInDeclined",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "walkin",
    designScreens: [
      {
        screenNumber: 87,
        title: "Visitor turned away",
        designFile: "GuardWalkInDeclined.dc.html",
      },
    ],
    exits: [
      { label: "Next visitor", target: "GuardScan" },
      { label: "Report a problem", target: "GuardIncident" },
    ],
  },
  {
    name: "GuardOnSite",
    navigator: "ShiftStack",
    alsoRegisteredIn: ["SignInStack"],
    kind: "screen",
    featureFolder: "onsite",
    designScreens: [
      {
        screenNumber: 88,
        title: "On site and check-out",
        designFile: "GuardOnSite.dc.html",
      },
    ],
    exits: [
      { label: "Out", target: null, note: "in place" },
      { label: "Out", target: "GuardCheckOut", note: "redirected Out" },
      { label: "Overstay banner", target: "GuardCheckOut" },
      { label: "Sync pill", target: "GuardSync" },
      { label: "Report incident", target: "GuardIncident" },
      { label: "Hand over shift", target: "GuardHandover" },
    ],
  },
  {
    name: "GuardCheckOut",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "onsite",
    designScreens: [
      {
        screenNumber: 89,
        title: "Check out",
        designFile: "GuardCheckOut.dc.html",
      },
    ],
    parameters: "param visitId",
    exits: [{ label: "Confirm check-out · 7:05 pm", target: "GuardOnSite" }],
  },
  {
    name: "GuardIncident",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "incident",
    designScreens: [
      {
        screenNumber: 90,
        title: "Report incident",
        designFile: "GuardIncident.dc.html",
      },
    ],
    parameters: "param context?",
    exits: [
      { label: "Send to estate office", target: "IncidentSent" },
      { label: "Photo", target: "CaptureSheet" },
    ],
  },
  {
    name: "IncidentSent",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "incident",
    designScreens: [
      {
        screenNumber: 91,
        title: "Incident sent",
        designFile: "IncidentSent.dc.html",
      },
    ],
    exits: [{ label: "Back to gate", target: "GuardScan" }],
  },
  {
    name: "GuardSOS",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "sos",
    designScreens: [
      { screenNumber: 92, title: "Emergency", designFile: "GuardSOS.dc.html" },
    ],
    exits: [
      { label: "Hold 2 s", target: "GuardSOSSent" },
      { label: "Emergency numbers", target: null, note: "system dialler" },
    ],
  },
  {
    name: "GuardSOSSent",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "sos",
    designScreens: [
      {
        screenNumber: 93,
        title: "Alert sent",
        designFile: "GuardSOSSent.dc.html",
      },
    ],
    exits: [
      { label: "Call security lead", target: "GuardCalling" },
      { label: "I’m safe now · cancel alert", target: "GuardScan" },
      { label: "Alert closed by estate", target: "GuardScan" },
    ],
  },
  {
    name: "GuardSync",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "sync",
    designScreens: [
      {
        screenNumber: 94,
        title: "Offline sync",
        designFile: "GuardSync.dc.html",
      },
    ],
    exits: [
      { label: "Try sync now", target: null, note: "in place" },
      {
        label: "Back",
        target: "GuardScan",
        note: "previous screen: opened from the chip on 74",
      },
      {
        label: "Back",
        target: "GuardOnSite",
        note: "previous screen: opened from the sync pill on 88",
      },
      {
        label: "Back",
        target: "GuardMenu",
        note: "previous screen: opened from Sync on 95",
      },
    ],
  },
  {
    name: "GuardMenu",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "menu",
    designScreens: [
      { screenNumber: 95, title: "Menu", designFile: "GuardMenu.dc.html" },
    ],
    exits: [
      { label: "Shift log", target: "GuardShiftLog" },
      { label: "On site now", target: "GuardOnSite" },
      { label: "Sync", target: "GuardSync" },
      { label: "Change shift PIN", target: "GuardChangePin" },
      { label: "Call estate office", target: "GuardCalling" },
      { label: "Emergency alert", target: "GuardSOS" },
      { label: "End shift and hand over", target: "GuardHandover" },
    ],
  },
  {
    name: "GuardShiftLog",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "menu",
    designScreens: [
      {
        screenNumber: 96,
        title: "Shift log",
        designFile: "GuardShiftLog.dc.html",
      },
    ],
    exits: [
      { label: "Filter chips", target: null, note: "in place" },
      {
        label: "Back",
        target: "GuardMenu",
        note: "only way out of the screen",
      },
    ],
  },
  {
    name: "GuardChangePin",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "menu",
    designScreens: [
      {
        screenNumber: 97,
        title: "Change PIN",
        designFile: "GuardChangePin.dc.html",
      },
    ],
    exits: [
      { label: "Save new PIN", target: "GuardMenu" },
      {
        label: "Third wrong current PIN",
        target: "GuardLocked",
        note: "stack switch",
      },
    ],
  },
  {
    name: "GuardHandover",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "menu",
    designScreens: [
      {
        screenNumber: 98,
        title: "Hand over shift",
        designFile: "GuardHandover.dc.html",
      },
    ],
    exits: [
      { label: "End my shift", target: "GuardShiftEnded" },
      { label: "5 visitors still inside", target: "GuardOnSite" },
    ],
  },
  {
    name: "GuardShiftEnded",
    navigator: "ShiftStack",
    kind: "screen",
    featureFolder: "menu",
    designScreens: [
      {
        screenNumber: 99,
        title: "Shift ended",
        designFile: "GuardShiftEnded.dc.html",
      },
    ],
    exits: [
      { label: "Back to sign-in", target: "GuardLogin", note: "stack switch" },
    ],
  },
  {
    name: "CaptureSheet",
    navigator: "Root",
    group: "Modals",
    kind: "sheet",
    featureFolder: "verdict",
    designScreens: [],
    notDesignedNote:
      "Built from the photo card of 84 · Visitor without a pass (GuardWalkIn.dc.html). Purpose: photo capture.",
    exits: [],
  },
  {
    name: "PlateSheet",
    navigator: "Root",
    group: "Modals",
    kind: "sheet",
    featureFolder: "verdict",
    designScreens: [],
    notDesignedNote:
      "Built from the photo card of 84 · Visitor without a pass (GuardWalkIn.dc.html). Purpose: plate capture.",
    exits: [],
  },
  {
    name: "SosIncoming",
    navigator: "Root",
    group: "Modals",
    kind: "sheet",
    featureFolder: "sos",
    designScreens: [],
    notDesignedNote:
      "Built from 93 · Alert sent (GuardSOSSent.dc.html). Purpose: alert raised at another gate.",
    exits: [],
  },
  {
    name: "ConfirmDialog",
    navigator: "Root",
    group: "Modals",
    kind: "sheet",
    featureFolder: "menu",
    designScreens: [],
    notDesignedNote:
      "Purpose: cancel request, cancel alert, end shift anyway, re-link phone.",
    exits: [],
  },
] as const satisfies readonly DesignRouteDefinition[];

export type GuardRouteName = DesignRouteName<typeof guardRoutes>;

export const guardExitTargetsAreRegistered: UnregisteredExitTargets<
  typeof guardRoutes
> = true;
