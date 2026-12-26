import type { Schema } from "@gatepass/api-client";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type {
  guardNavigators,
  GuardRouteName,
} from "../../navigation/route-map";
import type {
  CheckedInSummary,
  GateVerification,
  ShiftEndedSummary,
} from "../../services/gate/gateService";
import type { IncidentSentSummary } from "../../services/incident/incidentService";
import type { CallTarget } from "../../services/telephony/callService";
import type { TurnedAwaySummary } from "../../services/walkin/walkInService";
import type { CapturePhotoKind, ConfirmQuestion } from "./sheetTypes";

/**
 * A verdict screen shows the verdict it was opened with. The parameter is
 * absent only when the route is opened from the design route list.
 */
type VerdictParameters = { verification: GateVerification } | undefined;

/**
 * 85: who is called and what about. Without parameters (the menu's "Call
 * estate office") the estate office is called.
 */
export interface CallParameters {
  target: CallTarget;
  /** "Adaeze Obi"; the office and security-lead variants name themselves. */
  calleeName?: string;
  unitId?: string;
  unitLabel?: string;
  /** The household member to call, for `HOUSEHOLD`. */
  memberRef?: string;
  /** The walk-in the call is about (the phone's id of it). */
  walkInId?: string;
  /** The verdict the call is about, when it started on a verdict screen. */
  verification?: GateVerification;
  incidentId?: string;
  /** "Tolu Adeyemi" for the "About" row. */
  visitorName?: string;
  /** "Pass ended 6:00 pm" for the "Reason" row. */
  reasonText?: string;
  /** The plate noted on the verdict screen, and its watchlist warning. */
  plate?: string;
  plateWatchlistEntryId?: string;
  /** The verdict screen already logged the denial; "said no" adds nothing. */
  isDenialLogged?: boolean;
}

export type { GuardRouteName };

export type GuardNavigatorName = (typeof guardNavigators)[number]["name"];

/** Parameters of the routes that have a real screen. */
interface BuiltRouteParameters {
  /** 68: the first PIN with a `CHK-` code, or a new PIN with an `RST-` code. */
  GuardWelcome:
    | {
        mode: "setup";
        setupCode: string;
        guardFirstName: string;
        /** "Musa Abubakar", as the platform spells it. */
        guardName?: string;
        addedBy: string;
      }
    | {
        mode: "reset";
        resetCode: string;
        guardId: string;
        guardFirstName: string;
        guardName?: string;
      };
  /** 69: renders the answer of `POST /guard/guards/setup`. */
  GuardPinSet: { setup: Schema<"GuardSetupResponse"> };
  /** 71 */
  GuardLoginPin: {
    guardId: string;
    /** Set after a PIN reset: "New PIN saved. Type it to start your shift." */
    hasNewPin?: boolean;
    /** Set when the platform refused the reset code: the sheet opens again. */
    hasRejectedResetCode?: boolean;
  };
  /** The reset-code sheet over 71. */
  GuardPinReset: { guardId: string; hasRejectedCode?: boolean };
  /** 75–82: the verdict screens. */
  GuardResult: VerdictParameters;
  GuardCheck: VerdictParameters;
  GuardDeny: VerdictParameters;
  GuardDelivery: VerdictParameters;
  GuardStaffResult: VerdictParameters;
  GuardEvent: VerdictParameters;
  GuardExpired: VerdictParameters;
  GuardInvalid: VerdictParameters;
  /** 84: empty, prefilled ("Treat as no pass" on 81) or an open request. */
  GuardWalkIn:
    | {
        prefill?: { unitId: string | null; visitorName: string | null };
        walkInId?: string;
      }
    | undefined;
  /** 85 */
  GuardCalling: CallParameters | undefined;
  /** 86 */
  GuardNoAnswer: { walkInId: string } | undefined;
  /** 87: the visitor who was just turned away. */
  GuardWalkInDeclined: { summary: TurnedAwaySummary } | undefined;
  /** 90: who is involved, prefilled from where the guard came from. */
  GuardIncident: { involved?: string; visitId?: string } | undefined;
  /** 91 */
  IncidentSent: { summary: IncidentSentSummary } | undefined;
  /** 93: the alert this phone raised. */
  GuardSOSSent: { alertId: string } | undefined;
  /** The camera sheet; answers through `lib/sheetResults`. */
  CaptureSheet: { kind: CapturePhotoKind; sheetKey: string } | undefined;
  /** The plate sheet. */
  PlateSheet: { plate: string | null; sheetKey: string } | undefined;
  /** Another gate's emergency alert. */
  SosIncoming: { incidentId: string } | undefined;
  /** A question with two answers. */
  ConfirmDialog: (ConfirmQuestion & { sheetKey: string }) | undefined;
  /** 83: what was just checked in. */
  GuardCheckedIn: { summary: CheckedInSummary } | undefined;
  /** 89 */
  GuardCheckOut: { visitId: string } | undefined;
  /** 99: the shift that has just ended. */
  GuardShiftEnded: { summary: ShiftEndedSummary } | undefined;
}

/**
 * Typed route names; route names equal the design file base names.
 * Parameters are `undefined` until a screen's ticket adds its entry above
 * (for example `GuardCheckOut: { visitId: string }`).
 */
export type GuardRouteParamList = {
  [
    RouteName in GuardRouteName | GuardNavigatorName
  ]: RouteName extends keyof BuiltRouteParameters
    ? BuiltRouteParameters[RouteName]
    : undefined;
};

export type GuardStackNavigation =
  NativeStackNavigationProp<GuardRouteParamList>;

export type GuardRouteProp<RouteName extends keyof GuardRouteParamList> =
  RouteProp<GuardRouteParamList, RouteName>;
