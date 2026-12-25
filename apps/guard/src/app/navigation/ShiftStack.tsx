import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { guardRouteRegistry } from "../../navigation/route-registry";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(guardRouteRegistry, "ShiftStack");

/** Verdict screens fade in over the scanner rather than slide (75–83). */
const FADING_ROUTES: readonly string[] = [
  "GuardResult",
  "GuardCheck",
  "GuardDeny",
  "GuardDelivery",
  "GuardStaffResult",
  "GuardEvent",
  "GuardExpired",
  "GuardInvalid",
  "GuardCheckedIn",
  "GuardShiftEnded",
];

/** App state `onShift`: hub-and-spoke with GuardScan at the bottom (74–99). */
export function ShiftStack() {
  return (
    <Stack.Navigator
      initialRouteName="GuardScan"
      screenOptions={{ headerShown: false }}
    >
      {screens.map((screen) => (
        <Stack.Screen
          key={screen.name}
          name={screen.name}
          component={screenComponentFor(screen.name)}
          options={{
            presentation: screen.presentation,
            animation: FADING_ROUTES.includes(screen.name) ? "fade" : undefined,
            gestureEnabled: screen.name !== "GuardShiftEnded",
          }}
        />
      ))}
    </Stack.Navigator>
  );
}
