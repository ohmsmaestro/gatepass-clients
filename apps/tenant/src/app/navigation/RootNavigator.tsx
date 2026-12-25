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
import { tenantRouteRegistry } from "../../navigation/route-registry";
import { environment } from "../env";
import { AppStack } from "./AppStack";
import { AuthStack } from "./AuthStack";
import { navigationRef } from "./navigationRef";
import { OnboardingStack } from "./OnboardingStack";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const rootScreens = designRouteScreens(tenantRouteRegistry, "Root");

/** Root routes that belong to one session status; the rest are preview only. */
const ROOT_ROUTE_STATUS: Partial<Record<string, SessionStatus>> = {
  Boot: "booting",
  AccountDeleted: "signedOut",
  NoHome: "signedIn",
  ForceUpdate: "signedIn",
};

/** The navigator group each session status shows. */
const STATUS_GROUP: Record<SessionStatus, string> = {
  booting: "Boot",
  signedOut: "AuthStack",
  onboarding: "OnboardingStack",
  signedIn: "AppStack",
};

function rootScreenElements(status: SessionStatus | null) {
  return rootScreens
    .filter(
      (screen) => status === null || ROOT_ROUTE_STATUS[screen.name] === status,
    )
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
 * Root native stack: Boot (01) | AuthStack | OnboardingStack | AppStack |
 * NoHome, plus AccountDeleted (63).
 *
 * The groups are conditional on `useSessionStore().status`, so signing in,
 * finishing onboarding and signing out replace the whole tree and reset
 * history; no screen navigates across groups. `AppLock` (04) is not a route
 * here: it is an overlay drawn above the NavigationContainer (App.tsx).
 *
 * Development switch: with `EXPO_PUBLIC_DESIGN_PREVIEW=true` every group is
 * registered at once, so routes that are not built or not designed stay
 * reachable from the placeholders and from the route index.
 */
export function RootNavigator() {
  return environment.designPreview ? (
    <DesignPreviewNavigator />
  ) : (
    <SessionNavigator />
  );
}

function SessionNavigator() {
  const status = useSessionStore((session) => session.status);
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {status === "signedOut" ? (
        <Stack.Screen name="AuthStack" component={AuthStack} />
      ) : null}
      {status === "onboarding" ? (
        <Stack.Screen name="OnboardingStack" component={OnboardingStack} />
      ) : null}
      {status === "signedIn" ? (
        <Stack.Screen name="AppStack" component={AppStack} />
      ) : null}
      {rootScreenElements(status)}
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
      initialRouteName="Boot"
      screenOptions={{ headerShown: false }}
    >
      {rootScreenElements(null)}
      <Stack.Screen name="AuthStack" component={AuthStack} />
      <Stack.Screen name="OnboardingStack" component={OnboardingStack} />
      <Stack.Screen name="AppStack" component={AppStack} />
      <Stack.Screen
        name={DESIGN_ROUTE_INDEX_ROUTE_NAME}
        component={DesignRouteIndexScreen}
      />
    </Stack.Navigator>
  );
}
