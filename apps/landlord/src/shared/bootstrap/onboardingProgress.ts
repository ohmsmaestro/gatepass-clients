import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import {
  type OnboardingPolicy,
  type SessionAccount,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useCallback } from "react";
import { useLandlordNavigation } from "../../navigation/types";
import { resolveLandlordContext } from "./landlordContext";
import { loadOnboardingFacts, onboardingFactsFor } from "./onboardingFacts";
import {
  type OnboardingStepRoute,
  nextOnboardingStep,
} from "./onboardingSteps";
import { usePendingNavigationStore } from "./pendingNavigation";

/** The last `GET /landlord/onboarding` answer for the landlord of these memberships. */
function knownOnboardingFacts(memberships: Schema<"AuthMemberships">) {
  const landlordContext = resolveLandlordContext(memberships);
  return landlordContext?.role === "LANDLORD"
    ? onboardingFactsFor(landlordContext.landlordProfileId)
    : null;
}

/**
 * The landlord app's onboarding policy for the shared session functions:
 * reads `GET /landlord/onboarding` for a landlord, then decides. An account
 * without a landlord context also stays out of the main app; the root
 * navigator shows it the "no landlord account" notice.
 */
export function createLandlordOnboardingPolicy(
  apiClient: GatepassApiClient,
): OnboardingPolicy {
  return async (account: SessionAccount) => {
    const onboarding = await loadOnboardingFacts(
      apiClient,
      account.memberships,
    );
    return (
      nextOnboardingStep({
        pinSet: account.pinSet,
        memberships: account.memberships,
        onboarding: onboarding ?? knownOnboardingFacts(account.memberships),
      }) !== null
    );
  };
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
    onboarding: knownOnboardingFacts(session.memberships),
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
