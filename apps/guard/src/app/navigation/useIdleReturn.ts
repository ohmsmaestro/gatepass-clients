import { StackActions } from "@react-navigation/native";
import { useCallback, useEffect, useRef } from "react";
import { AppState, Keyboard } from "react-native";
import { noteGuardActivity } from "../../services/updates/guardActivity";
import { navigationRef } from "./navigationRef";
import type { GuardRouteName } from "./routes";

/** Idle this long on a screen other than the scanner returns to 74. */
const IDLE_RETURN_MILLISECONDS = 5 * 60_000;
const CHECK_MILLISECONDS = 15_000;

/**
 * Screens the guard is not pulled away from. The scanner is where idle
 * returns to. On the others the guard is legitimately not touching the
 * phone: waiting for the resident (84 moves on by itself when the request
 * expires), on a call in the dialler (85 still has to take the outcome),
 * or in an emergency (93 and the incoming alert stay until they are ended).
 */
const STAYS_OPEN: ReadonlySet<GuardRouteName> = new Set<GuardRouteName>([
  "GuardScan",
  "GuardWalkIn",
  "GuardCalling",
  "GuardSOSSent",
  "SosIncoming",
]);

interface NavigatorState {
  key: string;
  routes: readonly { name: string; state?: unknown }[];
}

function isNavigatorState(value: unknown): value is NavigatorState {
  return (
    typeof value === "object" &&
    value !== null &&
    "key" in value &&
    "routes" in value
  );
}

/** Closes any sheet over the shift stack, then pops the stack to 74. */
function returnToScanner(): void {
  const rootState = navigationRef.getRootState() as NavigatorState | undefined;
  if (rootState === undefined) {
    return;
  }
  const shiftRoute = rootState.routes.find(
    (route) => route.name === "ShiftStack",
  );
  if (shiftRoute === undefined) {
    return;
  }
  if (rootState.routes.length > 1) {
    navigationRef.dispatch({
      ...StackActions.popToTop(),
      target: rootState.key,
    });
  }
  if (
    isNavigatorState(shiftRoute.state) &&
    shiftRoute.state.routes.length > 1
  ) {
    navigationRef.dispatch({
      ...StackActions.popToTop(),
      target: shiftRoute.state.key,
    });
  }
}

/**
 * During a shift, five minutes without a touch on any screen but the
 * scanner returns to 74 (SYSTEM_DESIGN section 17, GRD-178). There is no
 * idle sign-out: a gate cannot stop for a PIN.
 *
 * Returns the handler to call for every touch (the navigator's wrapper
 * calls it in the capture phase and never takes the touch). A change of
 * screen, the keyboard being up and time spent outside the app (the
 * dialler) do not count as idle.
 */
export function useIdleReturnToScanner(isOnShift: boolean): () => void {
  const lastActivityAt = useRef(globalThis.performance.now());
  /** Starts the five minutes again without claiming the guard was there. */
  const restartIdleTimer = useCallback(() => {
    lastActivityAt.current = globalThis.performance.now();
  }, []);
  const noteActivity = useCallback(() => {
    restartIdleTimer();
    // The update rule and the scanner dim (GRD-138) also need to know the phone is in use.
    noteGuardActivity();
  }, [restartIdleTimer]);

  useEffect(() => {
    if (!isOnShift) {
      return undefined;
    }
    restartIdleTimer();
    const stopListeningToRoutes = navigationRef.isReady()
      ? navigationRef.addListener("state", noteActivity)
      : undefined;
    const appStateSubscription = AppState.addEventListener(
      "change",
      noteActivity,
    );
    const checkTimer = setInterval(() => {
      if (
        !navigationRef.isReady() ||
        AppState.currentState !== "active" ||
        Keyboard.isVisible()
      ) {
        restartIdleTimer();
        return;
      }
      const routeName = navigationRef.getCurrentRoute()?.name;
      if (
        routeName === undefined ||
        STAYS_OPEN.has(routeName as GuardRouteName)
      ) {
        restartIdleTimer();
        return;
      }
      if (
        globalThis.performance.now() - lastActivityAt.current >=
        IDLE_RETURN_MILLISECONDS
      ) {
        returnToScanner();
        restartIdleTimer();
      }
    }, CHECK_MILLISECONDS);
    return () => {
      clearInterval(checkTimer);
      appStateSubscription.remove();
      stopListeningToRoutes?.();
    };
  }, [isOnShift, noteActivity, restartIdleTimer]);

  return noteActivity;
}
