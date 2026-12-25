import { designRouteScreens, useApiClient } from "@gatepass/mobile-shell";
import { useToast } from "@gatepass/mobile-ui";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { View } from "react-native";
import {
  useDevicePassKeyRegistration,
  useOfflinePassSync,
} from "../../features/passes";
import { PushBanner, usePushHandling } from "../../features/notifications";
import { PendingDeletionSheet } from "../../features/privacy";
import { tenantRouteRegistry } from "../../navigation/route-registry";
import { usePendingNavigationStore } from "../../state/pendingNavigation";
import { useSignedInFoundation } from "../useSignedInFoundation";
import { MainTabs } from "./MainTabs";
import { replayHeldLinkNow, setLinkServices } from "./deepLinks";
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
const NO_SWIPE_BACK_ROUTES: ReadonlySet<string> = new Set([
  "PassCancelled",
  "TermsAccepted",
  "ProfileSaved",
  "MemberInvited",
  "PasswordChanged",
  "PhoneChanged",
  "PaymentSuccess",
  "CashConfirmed",
]);

/** Signed-in app: MainTabs, every pushed screen and the transparent-modal group. */
export function AppStack() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const showToast = useToast();
  // The phone's pass-signing key stays registered for the active home.
  useDevicePassKeyRegistration();
  // Passes made without internet are uploaded when the phone is online.
  useOfflinePassSync();
  // The live connection and the watch on the user's place in the home.
  useSignedInFoundation();
  // Channels, the device token, pushes in the foreground and notification taps.
  usePushHandling();

  useEffect(() => {
    // Links and notification taps are opened from outside any screen; they
    // borrow the app's clients and toast while this stack is mounted. A
    // link held while the app was locked or starting opens now.
    setLinkServices({ apiClient, queryClient, showToast });
    replayHeldLinkNow();
    return () => setLinkServices(null);
  }, [apiClient, queryClient, showToast]);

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

  return (
    <View style={{ flex: 1 }}>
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
              options={{
                gestureEnabled: !NO_SWIPE_BACK_ROUTES.has(screen.name),
              }}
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
      {/* A push that arrived while the app is open (TEN-113). */}
      <PushBanner />
      {/* A deletion request made on this phone that is still waiting (62). */}
      <PendingDeletionSheet />
    </View>
  );
}
