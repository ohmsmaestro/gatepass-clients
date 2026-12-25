import { designRouteScreens } from "@gatepass/mobile-shell";
import type { ParamListBase } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { landlordRouteRegistry } from "./route-registry";
import { screenComponentFor } from "./screen-components";

const Stack = createNativeStackNavigator<ParamListBase>();

const screens = designRouteScreens(landlordRouteRegistry, "UnitsStack");

/** Units tab (112, 115, 118). */
export function UnitsStack() {
  return (
    <Stack.Navigator
      initialRouteName="Properties"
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
