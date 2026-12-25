import { useLocation } from "react-router-dom";

/**
 * What one signed-out page hands to the next through router state. The
 * state lives in the browser's history entry, never in web storage, and
 * never holds a password or a code. A page opened without its state
 * redirects to the page that produces it.
 */
export interface SignInLocationState {
  /** Shown as a banner above the form. */
  notice?: "code-attempts-exceeded";
}

export interface ConfirmDeviceLocationState {
  challengeId: string;
  /** Server-masked phone the code went to: "+234 809 ••• 2200". */
  destinationMasked: string;
  /** ISO time the code may be sent again; `null` when the platform sent none. */
  resendAt: string | null;
  /** Console path to open after sign-in. */
  nextPath: string | null;
}

export interface ForgotPasswordSentLocationState {
  email: string;
}

export interface PasswordChangedLocationState {
  /** How many other sessions the platform ended; 0 when there were none. */
  otherSessionsSignedOutCount: number;
}

export interface RegisterReceivedLocationState {
  reference: string;
  callbackPhoneMasked: string;
  requesterName: string;
  estateName: string;
  units: number;
  /** The applicant's own number in E.164, as they typed it. */
  phone: string;
}

export interface LinkExpiredLocationState {
  reason: "expired" | "used";
  /** `reset`: a password-reset link; `welcome`: an approval or team-invite link. */
  linkKind: "reset" | "welcome";
}

/** Router state of the current page, or `null` when it was opened directly. */
export function useLocationState<LocationState>(
  requiredKey: keyof LocationState,
): LocationState | null {
  const location = useLocation();
  const locationState = location.state as Partial<LocationState> | null;
  if (
    locationState === null ||
    typeof locationState !== "object" ||
    locationState[requiredKey] === undefined
  ) {
    return null;
  }
  return locationState as LocationState;
}
