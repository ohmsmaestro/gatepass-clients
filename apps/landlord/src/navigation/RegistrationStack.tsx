import { designRouteScreens, useSessionStore } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { currentOnboardingStep } from "../shared/bootstrap/onboardingProgress";
import { useRegistrationDraftStore } from "../shared/bootstrap/registrationDraft";
import { landlordRouteRegistry } from "./route-registry";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(landlordRouteRegistry, "RegistrationStack");

/** Success screens are entered with `replace` and cannot be swiped away. */
const NO_SWIPE_BACK_ROUTES: ReadonlySet<string> = new Set([
  "CreatePin",
  "Kyc",
  "KycSuccess",
  "PayoutSaved",
]);

function chooseInitialRouteName(): string {
  const { status } = useSessionStore.getState();
  if (status === "onboarding") {
    // Resume at the first step the account still owes; an account that
    // owes nothing is here for the optional payout step.
    return currentOnboardingStep() ?? "PayoutSetup";
  }
  if (status === "signedIn") {
    return "PayoutSetup";
  }
  return "InviteLanding";
}

/**
 * Invite, sign-up, identity check and payout set-up (103–110). Signed out
 * it starts at the invite; with a session it resumes at the step the
 * account owes (create PIN, then the identity check).
 */
export function RegistrationStack() {
  // Read once: the first route must not change while the stack is mounted.
  const [initialRouteName] = useState(chooseInitialRouteName);
  // The registration in progress (and its token) does not outlive the stack.
  useEffect(() => () => useRegistrationDraftStore.getState().reset(), []);

  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{ headerShown: false }}
    >
      {screens.map((screen) => (
        <Stack.Screen
          key={screen.name}
          name={screen.name}
          component={screenComponentFor(screen.name)}
          options={{
            presentation: screen.presentation,
            gestureEnabled: !NO_SWIPE_BACK_ROUTES.has(screen.name),
          }}
        />
      ))}
    </Stack.Navigator>
  );
}
