import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useState } from "react";
import { useDeviceStore } from "../../state/deviceStore";
import { guardRouteRegistry } from "../../navigation/route-registry";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(guardRouteRegistry, "SetupStack");

/**
 * App state `unenrolled`: link the gate phone and set a PIN (67–69).
 * A phone that was linked a moment ago (device status `settingUp`) starts on
 * the first sync, which is also where an interrupted setup resumes.
 */
export function SetupStack() {
  const isSettingUp = useDeviceStore((device) => device.status === "settingUp");
  // Read once: the stack must not jump when the status changes under it.
  const [initialRouteName] = useState(
    isSettingUp ? "FirstSync" : "GuardActivate",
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
          options={{ presentation: screen.presentation }}
        />
      ))}
    </Stack.Navigator>
  );
}
