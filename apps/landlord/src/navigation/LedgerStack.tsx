import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { landlordRouteRegistry } from "./route-registry";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(landlordRouteRegistry, "LedgerStack");

/** Ledger tab (128, 130). */
export function LedgerStack() {
  return (
    <Stack.Navigator
      initialRouteName="Ledger"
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
