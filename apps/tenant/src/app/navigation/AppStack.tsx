import { designRouteScreens, useApiClient } from "@gatepass/mobile-shell";
import { ConnectionBanner, useToast } from "@gatepass/mobile-ui";
import { powerColors } from "@gatepass/tokens";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import { type ComponentType, useEffect } from "react";
import { View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { copy } from "../../copy/en";
import { useIsOnline } from "../../lib/connectivity";
import {
  useDevicePassKeyRegistration,
  useOfflinePassSync,
} from "../../features/passes/shared";
import {
  PushBanner,
  usePushHandling,
} from "../../features/notifications/shared";
import { PendingDeletionSheet } from "../../features/privacy";
import { tenantRouteRegistry } from "../../navigation/route-registry";
import { usePendingNavigationStore } from "../../state/pendingNavigation";
import { useReconnectSync } from "../useReconnectSync";
import { useSignedInFoundation } from "../useSignedInFoundation";
import { MainTabs } from "./MainTabs";
import { replayHeldLinkNow, setLinkServices } from "./deepLinks";
import { type TenantPermission, RequirePermission } from "./guards";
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

/**
 * Routes a household member may not open (TEN-203, PRD section 13):
 * tenancy terms, paying rent and disputes belong to the primary tenant;
 * electricity to the tenant and to members with "Buys power". The tab
 * screens 31, 34 and 40 and the receipt (41) draw their own member
 * variants, so they carry no guard. A link or a push that lands on a
 * guarded route sends the member Home with "You don’t have access".
 */
const ROUTE_PERMISSIONS: Readonly<Record<string, TenantPermission>> = {
  AgreementViewer: "OWNER",
  TermsChange: "OWNER",
  TermsAccepted: "OWNER",
  PayRent: "OWNER",
  PaymentAuth: "OWNER",
  TransferPending: "OWNER",
  UssdPending: "OWNER",
  PaymentSuccess: "OWNER",
  PaymentFailed: "OWNER",
  Dispute: "OWNER",
  DisputeSent: "OWNER",
  ConfirmCash: "OWNER",
  CashConfirmed: "OWNER",
  Power: "BUY_POWER",
  PowerPurchase: "BUY_POWER",
  AddMeter: "BUY_POWER",
  MeterSwitcherSheet: "BUY_POWER",
};

const guardedComponents = new Map<string, ComponentType>();

/** The screen of a route, behind `RequirePermission` when the route needs one. */
function guardedScreenComponentFor(routeName: string): ComponentType {
  const permission = ROUTE_PERMISSIONS[routeName];
  if (permission === undefined) {
    return screenComponentFor(routeName);
  }
  const knownComponent = guardedComponents.get(routeName);
  if (knownComponent !== undefined) {
    return knownComponent;
  }
  const ScreenComponent = screenComponentFor(routeName);
  function GuardedScreen() {
    return (
      <RequirePermission permission={permission as TenantPermission}>
        <ScreenComponent />
      </RequirePermission>
    );
  }
  GuardedScreen.displayName = `RequirePermission(${routeName})`;
  guardedComponents.set(routeName, GuardedScreen);
  return GuardedScreen;
}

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
  // Back online: token, offline queue, codes, mutations, queries, socket, payments.
  useReconnectSync();
  const isOnline = useIsOnline();
  const safeAreaInsets = useSafeAreaInsets();
  const safeAreaFrame = useSafeAreaFrame();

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
      {/* "No internet. Passes still work, payments will wait." on every
        signed-in screen (TEN-115). It takes the status-bar inset; the
        navigator has its own safe-area provider, which measures from
        where it is drawn, so the screens start right below the strip. */}
      {isOnline ? null : (
        <View
          style={{
            paddingTop: safeAreaInsets.top,
            backgroundColor: powerColors.offlineBannerBackground,
          }}
        >
          <ConnectionBanner message={copy.home.offline.banner} />
        </View>
      )}
      <SafeAreaProvider
        initialMetrics={{ insets: safeAreaInsets, frame: safeAreaFrame }}
      >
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
                component={guardedScreenComponentFor(screen.name)}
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
                component={guardedScreenComponentFor(screen.name)}
              />
            ))}
          </Stack.Group>
        </Stack.Navigator>
      </SafeAreaProvider>
      {/* A push that arrived while the app is open (TEN-113). */}
      <PushBanner />
      {/* A deletion request made on this phone that is still waiting (62). */}
      <PendingDeletionSheet />
    </View>
  );
}
