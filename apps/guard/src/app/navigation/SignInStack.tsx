import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import {
  type NativeStackScreenProps,
  createNativeStackNavigator,
} from "@react-navigation/native-stack";
import { useState } from "react";
import { guardRouteRegistry } from "../../navigation/route-registry";
import { screenComponentFor } from "./screen-components";

type SignInStackProps = NativeStackScreenProps<
  { SignInStack: { initialRouteName?: string } | undefined },
  "SignInStack"
>;

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(guardRouteRegistry, "SignInStack");

/** App states `signedOut`, `locked` and `briefing` (70–73). */
export function SignInStack({ route }: SignInStackProps) {
  // The root navigator passes the route the app state starts on (a locked
  // phone on 72, a signed-in guard on 73). Read once.
  const [initialRouteName] = useState(
    route.params?.initialRouteName ?? "GuardLogin",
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
