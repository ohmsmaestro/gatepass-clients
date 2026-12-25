import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import {
  type NativeStackScreenProps,
  createNativeStackNavigator,
} from "@react-navigation/native-stack";
import { useEffect } from "react";
import { guardRouteRegistry } from "../../navigation/route-registry";
import { screenComponentFor } from "./screen-components";

type ShiftStackProps = NativeStackScreenProps<
  { ShiftStack: { initialRouteName?: string; screen?: string } | undefined },
  "ShiftStack"
>;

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

/**
 * App states `onShift` and `sosActive`: hub-and-spoke with GuardScan at the
 * bottom (74–99). With an emergency alert open when the stack mounts, 93 is
 * pushed over the scanner, so "back to gate" still lands on 74.
 */
export function ShiftStack({ navigation, route }: ShiftStackProps) {
  const startsOnAlert = route.params?.initialRouteName === "GuardSOSSent";
  useEffect(() => {
    if (startsOnAlert) {
      navigation.navigate("ShiftStack", { screen: "GuardSOSSent" });
    }
    // Read once, when the stack mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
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
