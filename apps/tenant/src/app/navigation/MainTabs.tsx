import {
  DesignPlaceholderRoute,
  designRouteScreens,
} from "@gatepass/mobile-shell";
import { useTheme } from "@gatepass/mobile-ui";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import type { ParamListBase } from "@react-navigation/native";
import { tenantRouteRegistry } from "../../navigation/route-registry";
import { MeStack } from "./MeStack";

const Tabs = createBottomTabNavigator<ParamListBase>();

const tabScreens = designRouteScreens(tenantRouteRegistry, "MainTabs");

/**
 * Four tabs: Home · Passes · Payments · Me. The tab bar shows on
 * 16, 17, 18, 30, 31, 40 and 48 only. M0 uses the stock tab bar with token
 * colours; the design's custom `TabBar` (84 pt, icons) replaces it later.
 */
export function MainTabs() {
  const theme = useTheme();
  return (
    <Tabs.Navigator
      initialRouteName="Home"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.accent,
        tabBarInactiveTintColor: theme.colors.textSecondary,
        tabBarLabelStyle: {
          fontFamily: theme.fonts.interface.semiBold,
          fontSize: theme.fontSizes.tabLabel,
        },
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: theme.colors.border,
        },
        tabBarIcon: () => null,
      }}
    >
      {tabScreens.map((screen) => (
        <Tabs.Screen
          key={screen.name}
          name={screen.name}
          component={DesignPlaceholderRoute}
          options={{ tabBarLabel: screen.tabLabel ?? screen.name }}
        />
      ))}
      <Tabs.Screen
        name="MeStack"
        component={MeStack}
        options={{ tabBarLabel: "Me" }}
      />
    </Tabs.Navigator>
  );
}
