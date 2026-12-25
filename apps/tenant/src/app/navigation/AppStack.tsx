import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useEffect } from "react";
import {
  useDevicePassKeyRegistration,
  useOfflinePassSync,
} from "../../features/passes";
import { usePushRegistrar } from "../../lib/push";
import { tenantRouteRegistry } from "../../navigation/route-registry";
import { usePendingNavigationStore } from "../../state/pendingNavigation";
import { MainTabs } from "./MainTabs";
import { navigationRef } from "./navigationRef";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

/**
 * Screens pushed above the tabs (no tab bar), including routes whose first
 * home is another stack (`alsoRegisteredIn`).
 */
const pushedScreens = designRouteScreens(
  tenantRouteRegistry,
  "AppStack",
).filter((screen) => screen.route.group !== "Modals");

/** Sheets: NewPass (19), PaymentAuth (36), SignOutSheet (66) and the not-designed sheets. */
const modalScreens = designRouteScreens(
  tenantRouteRegistry,
  "AppStack",
  "Modals",
);

/** Result screens that must not be swiped away. */
const NO_SWIPE_BACK_ROUTES: ReadonlySet<string> = new Set(["PassCancelled"]);

/** Signed-in app: MainTabs, every pushed screen and the transparent-modal group. */
export function AppStack() {
  const pushRegistrar = usePushRegistrar();
  // The phone's pass-signing key stays registered for the active home.
  useDevicePassKeyRegistration();
  // Passes made without internet are uploaded when the phone is online.
  useOfflinePassSync();

  useEffect(() => {
    // "Make a real pass" on the first-run coach (15) asked for the sheet
    // before this stack existed.
    if (usePendingNavigationStore.getState().takeNewPassRequest()) {
      const openNewPass = () => {
        if (navigationRef.isReady()) {
          navigationRef.navigate("AppStack", { screen: "NewPass" });
        }
      };
      // After the first frame, so the tabs are under the sheet.
      const timer = setTimeout(openNewPass, 0);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, []);

  useEffect(() => {
    // Keeps the device token current; never prompts (the primer, 12, does).
    void pushRegistrar
      .readPermissionStatus()
      .then((permissionStatus) =>
        permissionStatus === "granted" ? pushRegistrar.register() : undefined,
      )
      .catch(() => undefined);
  }, [pushRegistrar]);

  return (
    <Stack.Navigator
      initialRouteName="MainTabs"
      screenOptions={{ headerShown: false }}
    >
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Group>
        {pushedScreens.map((screen) => (
          <Stack.Screen
            key={screen.name}
            name={screen.name}
            component={screenComponentFor(screen.name)}
            options={{ gestureEnabled: !NO_SWIPE_BACK_ROUTES.has(screen.name) }}
          />
        ))}
      </Stack.Group>
      <Stack.Group
        screenOptions={{
          presentation: "transparentModal",
          animation: "fade",
        }}
      >
        {modalScreens.map((screen) => (
          <Stack.Screen
            key={screen.name}
            name={screen.name}
            component={screenComponentFor(screen.name)}
          />
        ))}
      </Stack.Group>
    </Stack.Navigator>
  );
}
