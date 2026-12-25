import type { DeviceStatus } from "../state/deviceStore";
import type { GuardNavigatorName, GuardRouteName } from "./navigation/routes";

/**
 * Root state machine of the gate phone (guard ARCHITECTURE section 5.1).
 * Derived from the local database at bootstrap and on change.
 */
export type GuardAppState =
  "unenrolled" | "signedOut" | "locked" | "briefing" | "onShift" | "sosActive";

interface GuardAppStateTarget {
  stack: Exclude<GuardNavigatorName, "Root">;
  initialRoute: GuardRouteName;
}

/** Which stack and initial route each app state renders. */
export const guardAppStateTargets: Record<GuardAppState, GuardAppStateTarget> =
  {
    unenrolled: { stack: "SetupStack", initialRoute: "GuardActivate" },
    signedOut: { stack: "SignInStack", initialRoute: "GuardLogin" },
    locked: { stack: "SignInStack", initialRoute: "GuardLocked" },
    briefing: { stack: "SignInStack", initialRoute: "GuardShiftStart" },
    onShift: { stack: "ShiftStack", initialRoute: "GuardScan" },
    sosActive: { stack: "ShiftStack", initialRoute: "GuardSOSSent" },
  };

interface AppStateInput {
  deviceStatus: DeviceStatus;
  sessionState: "SIGNED_IN" | "ON_SHIFT" | null;
  isLocked: boolean;
  /** An emergency alert this phone raised is still open. */
  hasActiveSos?: boolean;
}

/**
 * `null` while the app is still booting. A phone that has just been linked
 * stays `unenrolled` (the setup stack) until its first PIN step is over.
 * `sosActive` is `onShift` with an open emergency alert: the shift stack
 * starts on 93, so killing the app during an alert reopens it.
 */
export function deriveGuardAppState({
  deviceStatus,
  sessionState,
  isLocked,
  hasActiveSos = false,
}: AppStateInput): GuardAppState | null {
  if (deviceStatus === "booting") {
    return null;
  }
  if (deviceStatus !== "enrolled") {
    return "unenrolled";
  }
  if (sessionState === "ON_SHIFT") {
    return hasActiveSos ? "sosActive" : "onShift";
  }
  if (isLocked) {
    return "locked";
  }
  return sessionState === "SIGNED_IN" ? "briefing" : "signedOut";
}
