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

/**
 * A verdict screen shows the verdict it was opened with. The parameter is
 * absent only when the route is opened from the design route list.
 */
type VerdictParameters = { verification: GateVerification } | undefined;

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
        addedBy: string;
      }
    | {
        mode: "reset";
        resetCode: string;
        guardId: string;
        guardFirstName: string;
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
