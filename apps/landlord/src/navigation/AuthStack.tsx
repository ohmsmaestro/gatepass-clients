import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { landlordRouteRegistry } from "./route-registry";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(landlordRouteRegistry, "AuthStack");

/** Result screens that must not be swiped away. */
const NO_SWIPE_BACK_ROUTES: ReadonlySet<string> = new Set([
  "ResetPasswordDone",
]);

/** Signed-out screens (100–102) and the new-device code step. */
export function AuthStack() {
  return (
    <Stack.Navigator
      initialRouteName="SignIn"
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
