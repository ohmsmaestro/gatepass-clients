import {
  designRouteScreens,
  useDevicePreferencesStore,
} from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { tenantRouteRegistry } from "../../navigation/route-registry";
import { useSignupFlowStore } from "../../state/signupFlow";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(tenantRouteRegistry, "AuthStack");

/** Result screens that must not be swiped away. */
const NO_SWIPE_BACK_ROUTES: ReadonlySet<string> = new Set([
  "ResetPasswordDone",
]);

/**
 * Signed-out screens: sign in, password reset, invite and sign-up (01–11).
 * A phone that has never been used starts at Welcome (10); afterwards the
 * stack starts at Sign in (02).
 */
export function AuthStack() {
  // Read once: the first route must not change while the stack is mounted.
  const [initialRouteName] = useState(() =>
    useDevicePreferencesStore.getState().firstLaunchDone ? "SignIn" : "Welcome",
  );
  // The sign-up in progress (and its token) does not outlive the stack.
  useEffect(() => () => useSignupFlowStore.getState().reset(), []);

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
