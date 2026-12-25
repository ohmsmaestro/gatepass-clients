import { DesignPlaceholderScreen } from "@gatepass/mobile-ui";
import {
  type ParamListBase,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import { createContext, type ReactNode, useContext, useMemo } from "react";
import {
  type DesignNavigatorDefinition,
  type DesignRouteDefinition,
  formatDesignScreenLabel,
} from "./design-route";

/** The navigation map of one app, indexed for lookups. */
export interface DesignRouteRegistry {
  navigators: readonly DesignNavigatorDefinition[];
  routes: readonly DesignRouteDefinition[];
  routesByName: ReadonlyMap<string, DesignRouteDefinition>;
  navigatorsByName: ReadonlyMap<string, DesignNavigatorDefinition>;
}

export function createDesignRouteRegistry(
  navigators: readonly DesignNavigatorDefinition[],
  routes: readonly DesignRouteDefinition[],
): DesignRouteRegistry {
  return {
    navigators,
    routes,
    routesByName: new Map(routes.map((route) => [route.name, route])),
    navigatorsByName: new Map(
      navigators.map((navigator) => [navigator.name, navigator]),
    ),
  };
}

/** Screen options the navigator files spread onto `<Stack.Screen>`. */
export interface DesignRouteScreen {
  name: string;
  route: DesignRouteDefinition;
  /** `transparentModal` for sheets, `card` otherwise. */
  presentation: "card" | "transparentModal";
  tabLabel: string | undefined;
}

/**
 * The routes one navigator registers, optionally narrowed to a group
 * (`Flow`, `Sheets`, `Modals`, `Pushed`). Navigator files map the result to
 * `<Stack.Screen>` elements, so no screen is registered by hand.
 */
export function designRouteScreens(
  registry: DesignRouteRegistry,
  navigatorName: string,
  group?: string,
): DesignRouteScreen[] {
  return registry.routes
    .filter(
      (route) =>
        route.navigator === navigatorName ||
        Boolean(route.alsoRegisteredIn?.includes(navigatorName)),
    )
    .filter((route) => group === undefined || route.group === group)
    .map((route) => ({
      name: route.name,
      route,
      presentation: route.kind === "sheet" ? "transparentModal" : "card",
      tabLabel: route.tabLabel,
    }));
}

/** Navigator names from the root's child down to the one that owns the route. */
function navigatorPathTo(
  registry: DesignRouteRegistry,
  routeName: string,
): string[] | null {
  const route = registry.routesByName.get(routeName);
  if (!route) {
    return null;
  }
  const navigatorPath: string[] = [];
  let currentNavigator = registry.navigatorsByName.get(route.navigator);
  while (currentNavigator && currentNavigator.parent !== null) {
    navigatorPath.unshift(currentNavigator.name);
    currentNavigator = registry.navigatorsByName.get(currentNavigator.parent);
  }
  return navigatorPath;
}

interface NestedNavigationTarget {
  name: string;
  params: { screen: string; params?: object } | undefined;
}

/**
 * Builds the nested `navigate` arguments for a route anywhere in the tree:
 * `Home` → `navigate("AppStack", { screen: "MainTabs", params: { screen: "Home" } })`.
 */
export function resolveDesignRouteTarget(
  registry: DesignRouteRegistry,
  routeName: string,
): NestedNavigationTarget | null {
  const navigatorPath = navigatorPathTo(registry, routeName);
  if (navigatorPath === null) {
    return null;
  }
  const screenNames = [...navigatorPath, routeName];
  const [firstScreenName, ...nestedScreenNames] = screenNames;
  if (firstScreenName === undefined) {
    return null;
  }
  let nestedParams: { screen: string; params?: object } | undefined;
  for (const screenName of nestedScreenNames.reverse()) {
    nestedParams = nestedParams
      ? { screen: screenName, params: nestedParams }
      : { screen: screenName };
  }
  return { name: firstScreenName, params: nestedParams };
}

const DesignRouteRegistryContext = createContext<DesignRouteRegistry | null>(
  null,
);

interface DesignRouteProviderProps {
  registry: DesignRouteRegistry;
  children: ReactNode;
}

export function DesignRouteProvider({
  registry,
  children,
}: DesignRouteProviderProps) {
  return (
    <DesignRouteRegistryContext.Provider value={registry}>
      {children}
    </DesignRouteRegistryContext.Provider>
  );
}

export function useDesignRouteRegistry(): DesignRouteRegistry {
  const registry = useContext(DesignRouteRegistryContext);
  if (registry === null) {
    throw new Error(
      "The design route registry must be read inside <DesignRouteProvider>.",
    );
  }
  return registry;
}

const KIND_LABELS: Record<DesignRouteDefinition["kind"], string | undefined> = {
  screen: undefined,
  sheet: "Sheet",
  overlay: "Overlay in the finished app",
  external: "Outside the app",
};

/**
 * The component every route renders until its real screen is built.
 * It reads its own route name, looks the route up in the navigation map and
 * shows the artboard citation with one button per exit.
 */
export function DesignPlaceholderRoute() {
  const registry = useDesignRouteRegistry();
  const navigation = useNavigation();
  const currentRoute = useRoute();
  const route = registry.routesByName.get(currentRoute.name);

  const designLabels = useMemo(
    () => (route ? route.designScreens.map(formatDesignScreenLabel) : []),
    [route],
  );

  function navigateToRoute(targetRouteName: string) {
    const target = resolveDesignRouteTarget(registry, targetRouteName);
    if (target === null) {
      return;
    }
    // The action bubbles up to the navigator that knows `target.name`.
    const rootNavigation = navigation as unknown as {
      navigate: (name: keyof ParamListBase, params?: object) => void;
    };
    rootNavigation.navigate(target.name, target.params);
  }

  return (
    <DesignPlaceholderScreen
      routeName={currentRoute.name}
      navigatorName={route?.navigator ?? "Unknown"}
      designLabels={designLabels}
      notDesignedNote={route?.notDesignedNote}
      kindLabel={route ? KIND_LABELS[route.kind] : undefined}
      parameters={route?.parameters}
      exits={route?.exits ?? []}
      onExitPress={(exit) => {
        if (exit.target !== null) {
          navigateToRoute(exit.target);
        }
      }}
      onBackPress={navigation.canGoBack() ? navigation.goBack : undefined}
    />
  );
}
