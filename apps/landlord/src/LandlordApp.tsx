import {
  ApiProvider,
  AppLockGate,
  DESIGN_ROUTE_INDEX_ROUTE_NAME,
  DesignRouteProvider,
  useGatepassFonts,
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
import { AppLockScreen, SplashArt } from "./features/auth";
import { linking } from "./navigation/linking";
import { navigationRef } from "./navigation/navigationRef";
import { RootNavigator } from "./navigation/RootNavigator";
import { landlordRouteRegistry } from "./navigation/route-registry";
import { useAccessDeniedRecovery } from "./shared/access/useAccessDeniedRecovery";
import { landlordProfileHeaders } from "./shared/api/landlordProfile";
import { environment } from "./shared/bootstrap/env";
import { CLIENT_NAME, refreshAccessToken } from "./shared/bootstrap/session";
import { useConnectivityWiring } from "./shared/connectivity/connectivity";
import { copy } from "./shared/copy/en";
import { PushPermissionPrompt } from "./shared/push/PushPermissionPrompt";
import { usePushHandling } from "./shared/push/usePushHandling";
import { StepUpProvider } from "./shared/stepUp/StepUpProvider";

void SplashScreen.preventAutoHideAsync();

/**
 * Root of the app: fonts, theme, API client, app lock, toasts, step-up
 * sheet, navigation.
 * The native splash stays up until Manrope and Space Grotesk are loaded.
 */
export function LandlordApp() {
  const { areFontsReady, error: fontError } = useGatepassFonts();
  const canRender = areFontsReady || fontError !== null;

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
          getAdditionalHeaders={landlordProfileHeaders}
        >
          <DesignRouteProvider registry={landlordRouteRegistry}>
            {/* The lock is drawn above the navigator, so the screen
                underneath is kept while the app is locked. */}
            <AppLockGate
              renderLockScreen={() => <AppLockScreen />}
              renderPrivacyCover={() => <SplashArt />}
            >
              {/* Toasts are drawn above the navigator and under the lock. */}
              <ToastProvider>
                {/* One PIN sheet for every step-up (ADR-09). */}
                <StepUpProvider>
                  <AppServices />
                  <ThemedNavigation />
                </StepUpProvider>
              </ToastProvider>
            </AppLockGate>
          </DesignRouteProvider>
        </ApiProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/**
 * Work that runs for the whole life of the app and draws nothing but the
 * notification pre-prompt: connectivity, push handling and the re-gate
 * after an `ACCESS_DENIED`.
 */
function AppServices() {
  useConnectivityWiring();
  usePushHandling();
  useAccessDeniedRecovery();
  return <PushPermissionPrompt />;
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
