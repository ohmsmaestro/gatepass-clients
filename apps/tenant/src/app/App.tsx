import {
  ApiProvider,
  AppLockGate,
  DESIGN_ROUTE_INDEX_ROUTE_NAME,
  DesignRouteProvider,
  useGatepassFonts,
  useSessionStore,
} from "@gatepass/mobile-shell";
import {
  Button,
  ThemeProvider,
  ToastProvider,
  useTheme,
} from "@gatepass/mobile-ui";
import {
  DefaultTheme,
  NavigationContainer,
  type Theme as NavigationTheme,
} from "@react-navigation/native";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { copy } from "../copy/en";
import { AppLock, SplashArt } from "../features/auth";
import { useConnectivityWiring } from "../lib/connectivity";
import { noteServerDate, restoreServerClockOffset } from "../lib/serverClock";
import { tenantRouteRegistry } from "../navigation/route-registry";
import { environment } from "./env";
import { linking } from "./navigation/linking";
import { navigationRef } from "./navigation/navigationRef";
import { RootNavigator } from "./navigation/RootNavigator";
import { CLIENT_NAME, refreshAccessToken } from "./session";

void SplashScreen.preventAutoHideAsync();
// The clock offset kept from the last API answer, for passes signed offline.
void restoreServerClockOffset().catch(() => undefined);

/**
 * Root of the app: fonts, theme, API client, app lock, navigation.
 * The native splash stays up until Manrope and Space Grotesk are loaded.
 */
export function TenantApp() {
  const { areFontsReady, error: fontError } = useGatepassFonts();
  const canRender = areFontsReady || fontError !== null;
  // Connection and foreground state feed the queries from the first frame.
  useConnectivityWiring();

  useEffect(() => {
    if (canRender) {
      void SplashScreen.hideAsync();
    }
  }, [canRender]);

  if (!canRender) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <ThemeProvider scheme="light">
        <ApiProvider
          baseUrl={environment.apiUrl}
          clientName={CLIENT_NAME}
          refreshAccessToken={refreshAccessToken}
          getAdditionalHeaders={tenancyHeaders}
          onServerDate={noteServerDate}
        >
          <DesignRouteProvider registry={tenantRouteRegistry}>
            {/* 04 · Unlock is drawn above the navigator, so the screen
                underneath is kept while the app is locked. */}
            <AppLockGate
              renderLockScreen={() => <AppLock />}
              renderPrivacyCover={() => <SplashArt />}
            >
              <ToastProvider>
                <ThemedNavigation />
              </ToastProvider>
            </AppLockGate>
          </DesignRouteProvider>
        </ApiProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/** Every request names the home it is about (`X-Tenancy-Id`). */
function tenancyHeaders(): Record<string, string> {
  const { activeTenancyId } = useSessionStore.getState();
  return activeTenancyId ? { "X-Tenancy-Id": activeTenancyId } : {};
}

function ThemedNavigation() {
  const theme = useTheme();
  const navigationTheme = useMemo<NavigationTheme>(
    () => ({
      ...DefaultTheme,
      dark: false,
      colors: {
        ...DefaultTheme.colors,
        primary: theme.colors.accent,
        background: theme.colors.background,
        card: theme.colors.surface,
        text: theme.colors.textPrimary,
        border: theme.colors.border,
      },
    }),
    [theme],
  );

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navigationTheme}
      linking={linking}
    >
      <StatusBar style="dark" />
      <RootNavigator />
      {environment.designPreview ? <DesignRoutesButton /> : null}
    </NavigationContainer>
  );
}

/** Development only: opens the list of every route from any screen. */
function DesignRoutesButton() {
  const safeAreaInsets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={[styles.routesButton, { top: safeAreaInsets.top + 4 }]}
    >
      <Button
        label={copy.developer.routesButton}
        variant="secondary"
        dimension="medium"
        isBlock={false}
        onPress={() => {
          if (navigationRef.isReady()) {
            navigationRef.navigate(DESIGN_ROUTE_INDEX_ROUTE_NAME);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  routesButton: { position: "absolute", alignSelf: "center" },
});
