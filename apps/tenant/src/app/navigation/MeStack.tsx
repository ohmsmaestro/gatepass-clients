import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { tenantRouteRegistry } from "../../navigation/route-registry";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(tenantRouteRegistry, "MeStack");

/** Me tab: Me (48) and Tenancy (31), both drawn with the tab bar. */
export function MeStack() {
  return (
    <Stack.Navigator
      initialRouteName="Me"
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
