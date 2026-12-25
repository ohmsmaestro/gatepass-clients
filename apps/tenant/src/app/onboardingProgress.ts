import {
  type SessionAccount,
  useDevicePreferencesStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useCallback } from "react";
import { usePushRegistrar } from "@gatepass/mobile-shell/native";
import { useTenantNavigation } from "./navigation/routes";
import {
  type OnboardingStepRoute,
  nextOnboardingStep,
} from "./onboardingSteps";

function stepForAccount(account: SessionAccount): OnboardingStepRoute | null {
  const seenUserIds = useDevicePreferencesStore.getState().firstRunSeenUserIds;
  return nextOnboardingStep({
    pinSet: account.pinSet,
    memberships: account.memberships,
    hasSeenFirstRun: seenUserIds.includes(account.user.id),
  });
}

/** The tenant app's onboarding policy for the shared session functions. */
export function tenantNeedsOnboarding(account: SessionAccount): boolean {
  return stepForAccount(account) !== null;
}

/** The step the signed-in account is at right now, from the session store. */
export function currentOnboardingStep(): OnboardingStepRoute | null {
  const session = useSessionStore.getState();
  if (session.user === null || session.memberships === null) {
    return null;
  }
  return stepForAccount({
    user: session.user,
    memberships: session.memberships,
    pinSet: session.pinSet,
  });
}

/**
 * Moves the onboarding stack forward: to the next step the account owes, or
 * out of onboarding into the main app when nothing is left.
 */
export function useOnboardingProgress() {
  const navigation = useTenantNavigation();
  const pushRegistrar = usePushRegistrar();

  const finishOnboarding = useCallback(() => {
    // The root navigator swaps to the main app when the status changes.
    useSessionStore.getState().completeOnboarding();
  }, []);

  const continueOnboarding = useCallback(() => {
    const nextStep = currentOnboardingStep();
    if (nextStep === null) {
      finishOnboarding();
      return;
    }
    navigation.reset({ index: 0, routes: [{ name: nextStep }] });
  }, [navigation, finishOnboarding]);

  /**
   * After the PIN is created: the notification primer (12), unless the OS
   * permission is already decided, in which case it is skipped entirely.
   */
  const continueAfterPin = useCallback(async () => {
    let permissionStatus: Awaited<
      ReturnType<typeof pushRegistrar.readPermissionStatus>
    > = "undetermined";
    try {
      permissionStatus = await pushRegistrar.readPermissionStatus();
    } catch {
      // Without an answer the primer is shown; it can still be skipped.
    }
    if (permissionStatus === "undetermined") {
      navigation.reset({ index: 0, routes: [{ name: "NotifPermission" }] });
      return;
    }
    if (permissionStatus === "granted") {
      void pushRegistrar.register();
    }
    continueOnboarding();
  }, [navigation, pushRegistrar, continueOnboarding]);

  return { continueOnboarding, finishOnboarding, continueAfterPin };
}
