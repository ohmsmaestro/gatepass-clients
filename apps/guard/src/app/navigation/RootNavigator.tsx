import {
  DESIGN_ROUTE_INDEX_ROUTE_NAME,
  DesignRouteIndexScreen,
  designRouteScreens,
} from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { guardRouteRegistry } from "../../navigation/route-registry";
import { useDeviceStore } from "../../state/deviceStore";
import { useGuardSessionStore } from "../../state/guardSessionStore";
import { useLockoutStore } from "../../state/lockoutStore";
import {
  type GuardAppState,
  deriveGuardAppState,
  guardAppStateTargets,
} from "../appState";
import { environment } from "../env";
import { navigationRef } from "./navigationRef";
import { screenComponentFor } from "./screen-components";
import { SetupStack } from "./SetupStack";
import { ShiftStack } from "./ShiftStack";
import { SignInStack } from "./SignInStack";
import { useIdleReturnToScanner } from "./useIdleReturn";
import { useActiveSosAlertId, useIncomingSosRouting } from "./useSosRouting";

const Stack = createNativeStackNavigator<ParamListBase>();

/** CaptureSheet, PlateSheet, SosIncoming, ConfirmDialog: available over every stack. */
const globalModalScreens = designRouteScreens(
  guardRouteRegistry,
  "Root",
  "Modals",
);

function globalModalElements() {
  return (
    <Stack.Group screenOptions={{ presentation: "transparentModal" }}>
      {globalModalScreens.map((screen) => (
        <Stack.Screen
          key={screen.name}
          name={screen.name}
          component={screenComponentFor(screen.name)}
        />
      ))}
    </Stack.Group>
  );
}

/** The app state, from the device, session and lockout stores. */
function useGuardAppState(): GuardAppState | null {
  const deviceStatus = useDeviceStore((device) => device.status);
  const sessionState = useGuardSessionStore(
    (store) => store.session?.state ?? null,
  );
  const isLocked = useLockoutStore(
    (lockout) => lockout.lockedUntilMilliseconds !== null,
  );
  const hasActiveSos = useActiveSosAlertId() !== null;
  return deriveGuardAppState({
    deviceStatus,
    sessionState,
    isLocked,
    hasActiveSos,
  });
}

/**
 * Renders SetupStack, SignInStack or ShiftStack from the app state (see
 * ../appState.ts): not enrolled → setup; enrolled with no guard on shift →
 * sign-in; guard on shift → the shift stack. Exactly one stack is mounted,
 * so switching resets history and Android back can never reach another
 * guard's screens.
 *
 * Development switch: with `EXPO_PUBLIC_DESIGN_PREVIEW=true` every stack is
 * registered at once, so routes that are not built stay reachable from the
 * placeholders and from the route index.
 */
export function RootNavigator() {
  return environment.designPreview ? (
    <DesignPreviewNavigator />
  ) : (
    <SessionNavigator />
  );
}

function SessionNavigator() {
  const appState = useGuardAppState();
  useIncomingSosRouting();
  const noteTouch = useIdleReturnToScanner(appState === "onShift");
  if (appState === null) {
    return null;
  }
  const target = guardAppStateTargets[appState];
  return (
    // Sees every touch on its way down, to know the guard is there; it
    // never takes one.
    <View
      style={styles.fill}
      onStartShouldSetResponderCapture={() => {
        noteTouch();
        return false;
      }}
    >
      <Stack.Navigator
        screenOptions={{ headerShown: false, animation: "fade" }}
      >
        {target.stack === "SetupStack" ? (
          <Stack.Screen name="SetupStack" component={SetupStack} />
        ) : null}
        {target.stack === "SignInStack" ? (
          <Stack.Screen
            name="SignInStack"
            component={SignInStack}
            // Only read when the stack mounts: inside it the screens move
            // between sign-in, lock and briefing themselves.
            initialParams={{ initialRouteName: target.initialRoute }}
          />
        ) : null}
        {target.stack === "ShiftStack" ? (
          <Stack.Screen
            name="ShiftStack"
            component={ShiftStack}
            // Only read when the stack mounts: 93 over 74 for an open alert.
            initialParams={{ initialRouteName: target.initialRoute }}
          />
        ) : null}
        {globalModalElements()}
      </Stack.Navigator>
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

function DesignPreviewNavigator() {
  const appState = useGuardAppState();
  useIncomingSosRouting();
  const targetStack = appState ? guardAppStateTargets[appState].stack : null;
  const targetRoute = appState
    ? guardAppStateTargets[appState].initialRoute
    : null;

  // Stands in for the conditional stacks: a change of stack still lands on
  // the right one with a clean history.
  useEffect(() => {
    if (targetStack && targetRoute && navigationRef.isReady()) {
      navigationRef.reset({
        index: 0,
        routes: [{ name: targetStack, params: { screen: targetRoute } }],
      });
    }
    // The route inside a stack is the screens' business; only a change of
    // stack resets.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetStack]);

  if (appState === null) {
    return null;
  }
  return (
    <Stack.Navigator
      initialRouteName={guardAppStateTargets[appState].stack}
      screenOptions={{ headerShown: false, animation: "fade" }}
    >
      <Stack.Screen name="SetupStack" component={SetupStack} />
      <Stack.Screen name="SignInStack" component={SignInStack} />
      <Stack.Screen name="ShiftStack" component={ShiftStack} />
      {globalModalElements()}
      <Stack.Screen
        name={DESIGN_ROUTE_INDEX_ROUTE_NAME}
        component={DesignRouteIndexScreen}
      />
    </Stack.Navigator>
  );
}
