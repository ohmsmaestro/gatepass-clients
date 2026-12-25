import { designRouteScreens } from "@gatepass/mobile-shell";
import { type IconName, TabBar } from "@gatepass/mobile-ui";
import {
  type BottomTabBarProps,
  createBottomTabNavigator,
} from "@react-navigation/bottom-tabs";
import { CommonActions, type ParamListBase } from "@react-navigation/native";
import { copy } from "../../copy/en";
import { tenantRouteRegistry } from "../../navigation/route-registry";
import { MeStack } from "./MeStack";
import { screenComponentFor } from "./screen-components";

const Tabs = createBottomTabNavigator<ParamListBase>();

const tabScreens = designRouteScreens(tenantRouteRegistry, "MainTabs");

const ME_TAB_NAME = "MeStack";
const ME_TAB_LABEL = "Me";

/** House, ticket, card and person, as the design draws them. */
const TAB_ICONS: Record<string, IconName> = {
  Home: "home",
  Passes: "ticket",
  Payments: "card",
  [ME_TAB_NAME]: "person",
};

/** Tab labels come from the navigation map. */
const tabLabels = new Map<string, string>([
  ...tabScreens.map(
    (screen) => [screen.name, screen.tabLabel ?? screen.name] as const,
  ),
  [ME_TAB_NAME, ME_TAB_LABEL],
]);

/**
 * Adapts the tab navigator to the design's `TabBar`. Pressing the current
 * tab emits `tabPress`, which pops that tab's stack to its root.
 */
function TenantTabBar({ state, navigation }: BottomTabBarProps) {
  const activeRoute = state.routes[state.index];
  return (
    <TabBar
      accessibilityLabel={copy.home.tabsLabel}
      items={state.routes.map((route) => ({
        key: route.key,
        label: tabLabels.get(route.name) ?? route.name,
        icon: TAB_ICONS[route.name] ?? "home",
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
 * Four tabs: Home · Passes · Payments · Me, with the design's tab bar
 * (84 pt, icons). The bar shows on 16, 17, 18, 30, 31, 40 and 48 only:
 * every other screen is pushed above the tabs.
 */
export function MainTabs() {
  return (
    <Tabs.Navigator
      initialRouteName="Home"
      // Android back from another tab's root goes to Home, then leaves the
      // app (TEN-103). Sheets and pushed screens close first: they are
      // routes of the stack above, which handles back before the tabs do.
      backBehavior="initialRoute"
      screenOptions={{ headerShown: false }}
      tabBar={(tabBarProps) => <TenantTabBar {...tabBarProps} />}
    >
      {tabScreens.map((screen) => (
        <Tabs.Screen
          key={screen.name}
          name={screen.name}
          component={screenComponentFor(screen.name)}
          options={{ tabBarLabel: screen.tabLabel ?? screen.name }}
        />
      ))}
      <Tabs.Screen
        name={ME_TAB_NAME}
        component={MeStack}
        options={{ tabBarLabel: ME_TAB_LABEL }}
      />
    </Tabs.Navigator>
  );
}
