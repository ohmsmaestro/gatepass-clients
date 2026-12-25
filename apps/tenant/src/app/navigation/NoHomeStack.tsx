import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useEffect } from "react";
import { usePendingNavigationStore } from "../../state/pendingNavigation";
import {
  useAccountRefreshOnForeground,
  useHomeAccessStore,
} from "../homeAccess";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

/**
 * The way back to a home: the invite code (07), asking the landlord for
 * one (08, 09), the tenancy review (13) and its result (14), with the
 * pages those open. They are the same screens the sign-up and the main
 * app use.
 */
const JOIN_ROUTES = [
  "JoinInvite",
  "NoInvite",
  "InviteRequestSent",
  "InviteReview",
  "TermsChange",
  "TenancyLinked",
  "LegalDocument",
] as const;

/**
 * Routes on which the user is not partway through joining a home. Asking
 * the landlord for an invite (08, 09) joins nothing, so a home that
 * arrives meanwhile opens the main app at once.
 */
const RESTING_ROUTES: ReadonlySet<string> = new Set([
  "NoHome",
  "NewPass",
  "NoInvite",
  "InviteRequestSent",
]);

/**
 * "Make your first pass" on Tenancy linked (14) asks for the New pass
 * sheet, which lives in the main app. This stands in for it here: it
 * leaves the request for the main app, which the root mounts next.
 */
function NewPassHandOff() {
  useEffect(() => {
    usePendingNavigationStore.getState().requestNewPass();
  }, []);
  return null;
}

/**
 * Signed in, but with no home (TEN-107): `NoHome` and the screens for
 * joining one. The root shows this stack instead of the main app while the
 * account has no home, and until a join that is under way has reached its
 * end, so "Tenancy linked" is not cut off by the new home arriving.
 */
export function NoHomeStack() {
  useAccountRefreshOnForeground();
  useEffect(
    () => () => useHomeAccessStore.setState({ isJoiningHome: false }),
    [],
  );

  return (
    <Stack.Navigator
      initialRouteName="NoHome"
      screenOptions={{ headerShown: false }}
      screenListeners={{
        state: (stateEvent) => {
          const navigationState = (
            stateEvent.data as {
              state?: { index: number; routes: { name: string }[] };
            }
          ).state;
          const focusedRouteName =
            navigationState?.routes[navigationState.index]?.name ?? "NoHome";
          const isJoiningHome = !RESTING_ROUTES.has(focusedRouteName);
          if (useHomeAccessStore.getState().isJoiningHome !== isJoiningHome) {
            useHomeAccessStore.setState({ isJoiningHome });
          }
        },
      }}
    >
      <Stack.Screen name="NoHome" component={screenComponentFor("NoHome")} />
      {JOIN_ROUTES.map((routeName) => (
        <Stack.Screen
          key={routeName}
          name={routeName}
          component={screenComponentFor(routeName)}
        />
      ))}
      <Stack.Screen name="NewPass" component={NewPassHandOff} />
    </Stack.Navigator>
  );
}
