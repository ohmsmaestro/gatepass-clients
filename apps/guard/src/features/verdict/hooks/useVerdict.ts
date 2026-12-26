import { useNavigation, useRoute } from "@react-navigation/native";
import { useKeepAwake } from "expo-keep-awake";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  GuardRouteParamList,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import type {
  DenyReason,
  VerdictScreen,
} from "../../../domain/verifier/verifier";
import {
  type CheckInRequest,
  type GateVerification,
  checkInVisitor,
  doubleCheckOnline,
  logDenial,
  watchOpenVerdict,
} from "../../../services/gate/gateService";
import { useDeviceStore } from "../../../state/deviceStore";

interface VerdictRoute {
  key: string;
  name: string;
  params?: { verification?: GateVerification };
}

/**
 * What every verdict screen starts from: the verdict it was opened with,
 * the way back to the scanner, the screen kept awake, the re-check when the
 * cache changes under an open verdict, and the online
 * double-check of section 7.4, which replaces the screen once when the
 * platform answers Allow for something this phone could not confirm.
 *
 * `verification` is `null` only when the route was opened without a
 * verdict (the design route list); the screen then returns to the scanner.
 */
export function useVerdict() {
  const navigation = useNavigation<GuardStackNavigation>();
  const route = useRoute() as VerdictRoute;
  const verification = route.params?.verification ?? null;
  useKeepAwake();

  const goToScanner = useCallback(() => {
    if (navigation.canGoBack()) {
      navigation.popToTop();
    } else {
      navigation.navigate("GuardScan");
    }
  }, [navigation]);

  useEffect(() => {
    if (verification === null) {
      goToScanner();
    }
  }, [verification, goToScanner]);

  /** Set when another verdict takes this screen's place: no denial is owed. */
  const isSuperseded = useRef(false);
  const hasAskedPlatform = useRef(false);
  useEffect(() => {
    if (verification === null || hasAskedPlatform.current) {
      return;
    }
    hasAskedPlatform.current = true;
    let isCurrent = true;
    void doubleCheckOnline(verification).then((platformVerification) => {
      if (!isCurrent || platformVerification === null) {
        return;
      }
      if (platformVerification.result === verification.result) {
        // The platform confirmed this verdict: same screen, now marked online.
        navigation.setParams({ verification: platformVerification });
        return;
      }
      isSuperseded.current = true;
      navigation.replace(platformVerification.result.screen, {
        verification: platformVerification,
      });
    });
    return () => {
      isCurrent = false;
    };
  }, [verification, navigation]);

  // A cache change while the verdict is open: a pass revoked before
  // "Check in" flips the screen to its Deny (SYSTEM_DESIGN section 9).
  useEffect(() => {
    if (verification === null) {
      return undefined;
    }
    return watchOpenVerdict(verification, (worseVerification) => {
      isSuperseded.current = true;
      navigation.replace(worseVerification.result.screen, {
        verification: worseVerification,
      });
    });
  }, [verification, navigation]);

  /** Opens another verdict screen in place of this one with the same verdict. */
  const replaceWith = useCallback(
    (screen: VerdictScreen, nextVerification: GateVerification) => {
      isSuperseded.current = true;
      navigation.replace(screen, { verification: nextVerification });
    },
    [navigation],
  );

  /** True once another verdict has taken this screen's place. */
  const wasSuperseded = useCallback(() => isSuperseded.current, []);

  return { navigation, verification, goToScanner, replaceWith, wasSuperseded };
}

/**
 * Logs the denial of a verdict exactly once (SYSTEM_DESIGN section 7.5).
 * With `shouldLogOnLeave` (the Deny screens) leaving the screen by any
 * route logs it too; a Check screen logs only when the guard denies.
 */
export function useDenialLog(
  verification: GateVerification | null,
  shouldLogOnLeave: boolean,
  wasSuperseded?: () => boolean,
) {
  const hasLogged = useRef(false);
  const [loggedAtMilliseconds, setLoggedAtMilliseconds] = useState<
    number | null
  >(null);
  const [isLogging, setIsLogging] = useState(false);

  const log = useCallback(
    async (denyReason?: DenyReason): Promise<number | null> => {
      if (verification === null || hasLogged.current) {
        return null;
      }
      hasLogged.current = true;
      setIsLogging(true);
      const loggedAt = await logDenial(verification, denyReason);
      setIsLogging(false);
      if (loggedAt === null) {
        // Not saved: the guard may try again.
        hasLogged.current = false;
      } else {
        setLoggedAtMilliseconds(loggedAt);
      }
      return loggedAt;
    },
    [verification],
  );

  /** A denial is not owed any more: the visitor was let in after all. */
  const cancel = useCallback(() => {
    hasLogged.current = true;
  }, []);

  useEffect(() => {
    if (!shouldLogOnLeave || verification === null) {
      return;
    }
    return () => {
      if (!hasLogged.current && wasSuperseded?.() !== true) {
        hasLogged.current = true;
        void logDenial(verification);
      }
    };
  }, [shouldLogOnLeave, verification, wasSuperseded]);

  return { log, cancel, loggedAtMilliseconds, isLogging };
}

export type CheckInState = "idle" | "saving" | "alreadyCheckedIn" | "failed";

/**
 * "Check in" for a verdict. Resolves the summary once the transaction has
 * committed; a second tap while saving does nothing.
 */
export function useCheckIn() {
  const [state, setState] = useState<CheckInState>("idle");
  const isSaving = useRef(false);

  const checkIn = useCallback(async (request: CheckInRequest) => {
    if (isSaving.current) {
      return null;
    }
    isSaving.current = true;
    setState("saving");
    const outcome = await checkInVisitor(request);
    isSaving.current = false;
    if (outcome.status === "checkedIn") {
      setState("idle");
      return outcome.summary;
    }
    setState(outcome.status);
    return null;
  }, []);

  return { checkIn, state, isSaving: state === "saving" };
}

/** Whether the last call to the platform got through. */
export function useIsOnline(): boolean {
  return useDeviceStore((device) => device.connectivity === "online");
}

export type VerdictRouteName = keyof Pick<
  GuardRouteParamList,
  | "GuardResult"
  | "GuardCheck"
  | "GuardDeny"
  | "GuardDelivery"
  | "GuardStaffResult"
  | "GuardEvent"
  | "GuardExpired"
  | "GuardInvalid"
>;
