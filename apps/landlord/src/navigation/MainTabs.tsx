import { type IconName, TabBar } from "@gatepass/mobile-ui";
import {
  type BottomTabBarProps,
  createBottomTabNavigator,
} from "@react-navigation/bottom-tabs";
import { CommonActions, type ParamListBase } from "@react-navigation/native";
import { copy } from "../shared/copy/en";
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

/** Line chart, building, card and person, as the design draws them. */
const TAB_ICONS: Record<TabStackName, IconName> = {
  OverviewStack: "lineChart",
  UnitsStack: "building",
  LedgerStack: "card",
  AccountStack: "person",
};

function isTabStackName(navigatorName: string): navigatorName is TabStackName {
  return navigatorName in TAB_STACK_COMPONENTS;
}

/** Tab order and labels come from the navigation map. */
const tabStacks = landlordNavigators.flatMap((navigator) =>
  navigator.parent === "MainTabs" && isTabStackName(navigator.name)
    ? [{ name: navigator.name, tabLabel: navigator.tabLabel }]
    : [],
);

const tabLabels = new Map<string, string>(
  tabStacks.map((tabStack) => [tabStack.name, tabStack.tabLabel]),
);

/**
 * Adapts the tab navigator to the design's `TabBar`. Pressing the current
 * tab emits `tabPress`, which pops that tab's stack to its root.
 */
function LandlordTabBar({ state, navigation }: BottomTabBarProps) {
  const activeRoute = state.routes[state.index];
  return (
    <TabBar
      accessibilityLabel={copy.tabs.accessibilityLabel}
      items={state.routes.map((route) => ({
        key: route.key,
        label: tabLabels.get(route.name) ?? route.name,
        icon: isTabStackName(route.name) ? TAB_ICONS[route.name] : "home",
      }))}
      activeKey={activeRoute?.key ?? ""}
      onItemPress={(routeKey) => {
        const pressedRoute = state.routes.find(
          (route) => route.key === routeKey,
        );
        if (!pressedRoute) {
          return;
        }
        const pressEvent = navigation.emit({
          type: "tabPress",
          target: pressedRoute.key,
          canPreventDefault: true,
        });
        if (
          pressedRoute.key !== activeRoute?.key &&
          !pressEvent.defaultPrevented
        ) {
          navigation.dispatch({
            ...CommonActions.navigate(pressedRoute.name, pressedRoute.params),
            target: state.key,
          });
        }
      }}
      onItemLongPress={(routeKey) => {
        navigation.emit({ type: "tabLongPress", target: routeKey });
      }}
    />
  );
}

/**
 * Four tabs: Overview · Units · Ledger · Account, with the design's tab
 * bar. The bar shows on 111, 112, 115, 118, 128, 130, 133 and 137 only:
 * every other screen is a root-level route above the tabs.
 */
export function MainTabs() {
  return (
    <Tabs.Navigator
      initialRouteName="OverviewStack"
      screenOptions={{ headerShown: false }}
      tabBar={(tabBarProps) => <LandlordTabBar {...tabBarProps} />}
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
