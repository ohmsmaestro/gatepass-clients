import {
  AppText,
  Card,
  HeaderBar,
  Screen,
  useTheme,
} from "@gatepass/mobile-ui";
import { type ParamListBase, useNavigation } from "@react-navigation/native";
import { Pressable, StyleSheet, View } from "react-native";
import {
  resolveDesignRouteTarget,
  useDesignRouteRegistry,
} from "./design-navigation";
import { formatDesignScreenLabel } from "./design-route";

/** Route name the apps register this screen under in design preview. */
export const DESIGN_ROUTE_INDEX_ROUTE_NAME = "DesignRouteIndex";

/**
 * Development only: every route of the app in one list, so routes that are
 * not built yet (and routes behind sign-in) stay one tap away while the
 * navigators are gated on the session.
 */
export function DesignRouteIndexScreen() {
  const theme = useTheme();
  const registry = useDesignRouteRegistry();
  const navigation = useNavigation();

  function openRoute(routeName: string) {
    const target = resolveDesignRouteTarget(registry, routeName);
    if (target === null) {
      return;
    }
    const rootNavigation = navigation as unknown as {
      navigate: (name: keyof ParamListBase, params?: object) => void;
    };
    rootNavigation.navigate(target.name, target.params);
  }

  return (
    <Screen>
      <HeaderBar
        title="Design routes"
        onBackPress={navigation.canGoBack() ? navigation.goBack : undefined}
      />
      <Card isPadded={false}>
        {registry.routes.map((route, routePosition) => (
          <Pressable
            key={route.name}
            accessibilityRole="button"
            onPress={() => openRoute(route.name)}
            style={[
              styles.row,
              {
                minHeight: theme.sizes.touchTarget,
                paddingHorizontal: theme.spacing.cardPadding,
                borderTopColor: theme.colors.hairline,
                borderTopWidth: routePosition === 0 ? 0 : 1,
              },
            ]}
          >
            <View style={styles.rowText}>
              <AppText variant="bodySmall" weight="semiBold">
                {route.name}
              </AppText>
              <AppText variant="meta" tone="secondary">
                {route.designScreens.length > 0
                  ? route.designScreens.map(formatDesignScreenLabel).join(" · ")
                  : "Not designed"}
              </AppText>
            </View>
          </Pressable>
        ))}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { justifyContent: "center", paddingVertical: 8 },
  rowText: { gap: 2 },
});
