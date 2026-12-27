import {
  DESIGN_ROUTE_INDEX_ROUTE_NAME,
  DesignRouteIndexScreen,
  type SessionStatus,
  designRouteScreens,
  useSessionStore,
} from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useEffect } from "react";
import { useAppVersionStore } from "../shared/appVersion/appVersion";
import { useActiveLandlordProfileStore } from "../shared/bootstrap/activeLandlordProfile";
import { environment } from "../shared/bootstrap/env";
import { LandlordChooserScreen } from "../shared/bootstrap/LandlordContextChooser";
import {
  needsLandlordChoice,
  resolveLandlordContext,
} from "../shared/bootstrap/landlordContext";
import { usePendingNavigationStore } from "../shared/bootstrap/pendingNavigation";
import { usePushRegistrar } from "@gatepass/mobile-shell/native";
import {
  STATE_KIT_GALLERY_ROUTE_NAME,
  StateKitGalleryScreen,
} from "../shared/states/StateKitGalleryScreen";
import { AuthStack } from "./AuthStack";
import { flowScreens, sheetScreens } from "./FlowScreens";
import { MainTabs } from "./MainTabs";
import { navigationRef } from "./navigationRef";
import { RegistrationStack } from "./RegistrationStack";
import { landlordRouteRegistry } from "./route-registry";
import { screenComponentFor } from "./screen-components";
import { openHeldLandlordTarget } from "./targetDelivery";

const Stack = createNativeStackNavigator<ParamListBase>();

/** Splash, the "no landlord account" notice and the forced update. */
const bootScreens = designRouteScreens(landlordRouteRegistry, "Root", "Boot");

/** Flow routes a signed-out or half-registered user can open (106 links to them). */
const LEGAL_ROUTES: ReadonlySet<string> = new Set(["Terms", "PrivacyPolicy"]);
/** Sheets a signed-out user can open. */
const SIGNED_OUT_SHEET_ROUTES: ReadonlySet<string> = new Set([
  "InviteCodeEntry",
]);

/** The navigator group each session status shows. */
const STATUS_GROUP: Record<SessionStatus, string> = {
  booting: "Splash",
  signedOut: "AuthStack",
  onboarding: "RegistrationStack",
  signedIn: "MainTabs",
};

function screenElements(
  screens: typeof flowScreens,
  isIncluded: (routeName: string) => boolean = () => true,
) {
  return screens
    .filter((screen) => isIncluded(screen.name))
    .map((screen) => (
      <Stack.Screen
        key={screen.name}
        name={screen.name}
        component={screenComponentFor(screen.name)}
        options={{ presentation: screen.presentation }}
      />
    ));
}

/**
 * Root native stack: Splash | AuthStack | RegistrationStack | MainTabs, the
 * flow screens without a tab bar and the sheets.
 *
 * The groups are conditional on the bootstrap state (landlord SYSTEM_DESIGN
 * section 3): signing in, finishing set-up and signing out replace the
 * whole tree and reset history, so no screen navigates across the gate. The
 * app lock is not a route: it is an overlay above the NavigationContainer
 * (LandlordApp.tsx).
 *
 * Development switch: with `EXPO_PUBLIC_DESIGN_PREVIEW=true` every group is
 * registered at once, so routes that are not built or not designed stay
 * reachable from the placeholders and from the route index.
 */
export function RootNavigator() {
  useSignedInEffects();
  return environment.designPreview ? (
    <DesignPreviewNavigator />
  ) : (
    <SessionNavigator />
  );
}

/** Work that starts when the main app is mounted. */
function useSignedInEffects() {
  const status = useSessionStore((session) => session.status);
  const pushRegistrar = usePushRegistrar();
  const isChoosingLandlord = useNeedsLandlordChoice();

  // A push tap or a `gatepass://landlord/…` link that arrived before the
  // main app existed is opened after the gate, above its tab root.
  useEffect(() => {
    if (status !== "signedIn" || isChoosingLandlord) {
      return undefined;
    }
    const timer = setTimeout(openHeldLandlordTarget, 0);
    return () => clearTimeout(timer);
  }, [status, isChoosingLandlord]);

  useEffect(() => {
    if (status !== "signedIn") {
      return undefined;
    }
    // "Add your first property" on 110 asked for the route before the main
    // app existed.
    const requestedRoute = usePendingNavigationStore
      .getState()
      .takeRequestedRoute();
    if (requestedRoute === null) {
      return undefined;
    }
    // After the first frame, so the tabs are under the pushed screen.
    const timer = setTimeout(() => {
      if (navigationRef.isReady()) {
        navigationRef.navigate(requestedRoute);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, [status]);

  useEffect(() => {
    if (status !== "signedIn") {
      return;
    }
    // Keeps the device token current; never prompts.
    void pushRegistrar
      .readPermissionStatus()
      .then((permissionStatus) =>
        permissionStatus === "granted" ? pushRegistrar.register() : undefined,
      )
      .catch(() => undefined);
  }, [status, pushRegistrar]);
}

/** Whether "Which landlord?" stands between sign-in and the main app. */
function useNeedsLandlordChoice(): boolean {
  const memberships = useSessionStore((session) => session.memberships);
  const selectedProfileId = useActiveLandlordProfileStore(
    (activeProfile) => activeProfile.selectedProfileId,
  );
  return needsLandlordChoice(memberships, selectedProfileId);
}

function SessionNavigator() {
  const status = useSessionStore((session) => session.status);
  const isUpdateRequired = useAppVersionStore(
    (appVersion) => appVersion.isUpdateRequired,
  );
  const isChoosingLandlord = useNeedsLandlordChoice();
  const hasLandlordAccess = useSessionStore(
    (session) => resolveLandlordContext(session.memberships) !== null,
  );
  const hasSession = status === "onboarding" || status === "signedIn";

  // A build the platform no longer supports gets the update screen alone,
  // whatever the session (platform SYSTEM_DESIGN section 3).
  if (isUpdateRequired) {
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {screenElements(
          bootScreens,
          (routeName) => routeName === "ForceUpdate",
        )}
      </Stack.Navigator>
    );
  }

  if (status === "booting" || (hasSession && !hasLandlordAccess)) {
    const onlyRouteName = status === "booting" ? "Splash" : "NoLandlordAccess";
    return (
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {screenElements(
          bootScreens,
          (routeName) => routeName === onlyRouteName,
        )}
        {/* An account without a landlord membership can still open an
            invite link and accept it (TICKETS LND-137). */}
        {status === "booting" ? null : (
          <Stack.Screen
            name="RegistrationStack"
            component={RegistrationStack}
            navigationKey={status}
          />
        )}
      </Stack.Navigator>
    );
  }

  // A caretaker for several landlords chooses one before the main app
  // (TICKETS LND-206); the choice mounts the navigator below.
  if (status === "signedIn" && isChoosingLandlord) {
    return <LandlordChooserScreen />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {status === "signedOut" ? (
        <Stack.Screen name="AuthStack" component={AuthStack} />
      ) : null}
      {status === "signedIn" ? (
        <Stack.Screen name="MainTabs" component={MainTabs} />
      ) : null}
      {/* The key drops the stack's history whenever the status changes. */}
      <Stack.Screen
        name="RegistrationStack"
        component={RegistrationStack}
        navigationKey={status}
      />
      <Stack.Group>
        {screenElements(
          flowScreens,
          (routeName) => status === "signedIn" || LEGAL_ROUTES.has(routeName),
        )}
      </Stack.Group>
      <Stack.Group screenOptions={{ presentation: "transparentModal" }}>
        {screenElements(
          sheetScreens,
          (routeName) =>
            status === "signedIn" ||
            (status === "signedOut" && SIGNED_OUT_SHEET_ROUTES.has(routeName)),
        )}
      </Stack.Group>
    </Stack.Navigator>
  );
}

function DesignPreviewNavigator() {
  const status = useSessionStore((session) => session.status);

  // Stands in for the conditional groups: a session change still lands on
  // the right group with a clean history.
  useEffect(() => {
    if (status !== "booting" && navigationRef.isReady()) {
      navigationRef.reset({
        index: 0,
        routes: [{ name: STATUS_GROUP[status] }],
      });
    }
  }, [status]);

  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{ headerShown: false }}
    >
      {screenElements(bootScreens)}
      <Stack.Screen name="AuthStack" component={AuthStack} />
      <Stack.Screen
        name="RegistrationStack"
        component={RegistrationStack}
        navigationKey={status}
      />
      <Stack.Screen name="MainTabs" component={MainTabs} />
      <Stack.Group>{screenElements(flowScreens)}</Stack.Group>
      <Stack.Group screenOptions={{ presentation: "transparentModal" }}>
        {screenElements(sheetScreens)}
      </Stack.Group>
      <Stack.Screen
        name={DESIGN_ROUTE_INDEX_ROUTE_NAME}
        component={DesignRouteIndexScreen}
      />
      <Stack.Screen
        name={STATE_KIT_GALLERY_ROUTE_NAME}
        component={StateKitGalleryScreen}
      />
    </Stack.Navigator>
  );
}
