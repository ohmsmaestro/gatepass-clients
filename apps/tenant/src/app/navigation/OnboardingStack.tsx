import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useState } from "react";
import { tenantRouteRegistry } from "../../navigation/route-registry";
import { currentOnboardingStep } from "../onboardingProgress";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(tenantRouteRegistry, "OnboardingStack");

/** Steps that cannot be left by swiping back. */
const NO_SWIPE_BACK_ROUTES: ReadonlySet<string> = new Set([
  "CreatePin",
  "TenancyLinked",
  "FirstPass",
]);

/**
 * Signed in but not yet home: PIN, notifications, invite review (12–15).
 * The stack resumes at the first step the account still owes, so a user who
 * closed the app half-way does not start again.
 */
export function OnboardingStack() {
  // Read once: the first route must not change while the stack is mounted.
  const [initialRouteName] = useState(
    () => currentOnboardingStep() ?? "CreatePin",
  );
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
