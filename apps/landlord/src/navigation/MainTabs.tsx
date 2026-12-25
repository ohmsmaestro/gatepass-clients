import { useTheme } from "@gatepass/mobile-ui";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import type { ParamListBase } from "@react-navigation/native";
import { AccountStack } from "./AccountStack";
import { LedgerStack } from "./LedgerStack";
import { OverviewStack } from "./OverviewStack";
import { landlordNavigators } from "./route-map";
import { UnitsStack } from "./UnitsStack";

const Tabs = createBottomTabNavigator<ParamListBase>();

const TAB_STACK_COMPONENTS = {
  OverviewStack,
  UnitsStack,
  LedgerStack,
  AccountStack,
} as const;

type TabStackName = keyof typeof TAB_STACK_COMPONENTS;

function isTabStackName(navigatorName: string): navigatorName is TabStackName {
  return navigatorName in TAB_STACK_COMPONENTS;
}

/** Tab order and labels come from the navigation map. */
const tabStacks = landlordNavigators.flatMap((navigator) =>
  navigator.parent === "MainTabs" && isTabStackName(navigator.name)
    ? [{ name: navigator.name, tabLabel: navigator.tabLabel }]
    : [],
);

/**
 * Four tabs: Overview · Units · Ledger · Account. The tab bar shows on
 * 111, 112, 115, 118, 128, 130, 133 and 137 only. M0 uses the stock tab bar
 * with token colours; the design's custom `TabBar` replaces it later.
 */
export function MainTabs() {
  const theme = useTheme();
  return (
    <Tabs.Navigator
      initialRouteName="OverviewStack"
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
      {tabStacks.map((tabStack) => (
        <Tabs.Screen
          key={tabStack.name}
          name={tabStack.name}
          component={TAB_STACK_COMPONENTS[tabStack.name]}
          options={{ tabBarLabel: tabStack.tabLabel }}
        />
      ))}
    </Tabs.Navigator>
  );
}
