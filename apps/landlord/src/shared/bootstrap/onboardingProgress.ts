import { type SessionAccount, useSessionStore } from "@gatepass/mobile-shell";
import { useCallback } from "react";
import { useLandlordNavigation } from "../../navigation/types";
import {
  type OnboardingStepRoute,
  nextOnboardingStep,
} from "./onboardingSteps";
import { usePendingNavigationStore } from "./pendingNavigation";

/**
 * The landlord app's onboarding policy for the shared session functions.
 * An account without a landlord context also stays out of the main app;
 * the root navigator shows it the "no landlord account" notice.
 */
export function landlordNeedsOnboarding(account: SessionAccount): boolean {
  return (
    nextOnboardingStep({
      pinSet: account.pinSet,
      memberships: account.memberships,
    }) !== null
  );
}

/** The step the signed-in account is at right now, from the session store. */
export function currentOnboardingStep(): OnboardingStepRoute | null {
  const session = useSessionStore.getState();
  if (session.memberships === null) {
    return null;
  }
  const nextStep = nextOnboardingStep({
    pinSet: session.pinSet,
    memberships: session.memberships,
  });
  return nextStep === "NoLandlordAccess" ? null : nextStep;
}

/**
 * Moves the registration stack forward once a session exists: to the next
 * step the account owes, or out of set-up into the main app.
 */
export function useOnboardingProgress() {
  const navigation = useLandlordNavigation();

  /** "Go to dashboard": the root navigator swaps to the main app. */
  const goToDashboard = useCallback(() => {
    if (useSessionStore.getState().status === "onboarding") {
      useSessionStore.getState().completeOnboarding();
      return;
    }
    navigation.navigate("MainTabs");
  }, [navigation]);

  /** "Add your first property" (110): the main app, then 113 on top. */
  const goToAddProperty = useCallback(() => {
    if (useSessionStore.getState().status === "onboarding") {
      usePendingNavigationStore.getState().requestRoute("AddProperty");
      useSessionStore.getState().completeOnboarding();
      return;
    }
    navigation.navigate("AddProperty");
  }, [navigation]);

  const continueOnboarding = useCallback(() => {
    const nextStep = currentOnboardingStep();
    if (nextStep === null) {
      goToDashboard();
      return;
    }
    navigation.reset({ index: 0, routes: [{ name: nextStep }] });
  }, [navigation, goToDashboard]);

  return { continueOnboarding, goToDashboard, goToAddProperty };
}
