import {
  ApiProvider,
  AppLockGate,
  DESIGN_ROUTE_INDEX_ROUTE_NAME,
  DesignRouteProvider,
  useGatepassFonts,
  sendPendingSessionRevocation,
  useSessionStore,
} from "@gatepass/mobile-shell";
import {
  readClientHeaders,
  useQueryCachePersistence,
} from "@gatepass/mobile-shell/native";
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
import { useQueryClient } from "@tanstack/react-query";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { AppToastBridge } from "../components/AppToastBridge";
import { DeviceIntegrityWarning } from "../components/DeviceIntegrityWarning";
import { GlobalErrorHandling } from "../components/GlobalErrorHandling";
import { RootErrorBoundary } from "../components/RootErrorBoundary";
import { StepUpPinSheet } from "../components/StepUpPinSheet";
import { copy } from "../copy/en";
import { AppLock } from "../features/auth";
import { SplashArt } from "../features/auth/shared";
import { redactPersistedQueryData, shouldPersistQueryKey } from "../data/keys";
import { initializeAnalytics, trackScreenView } from "../lib/analytics";
import { RUNNING_APP_VERSION } from "../lib/appVersion";
import { noteCrashRoute } from "../lib/crashReport";
import { startDeviceIntegrityCheck } from "../lib/deviceIntegrity";
import { useConnectivityWiring, useIsOnline } from "../lib/connectivity";
import { deleteCachedReceiptPdfsOnWipe } from "../lib/receiptFiles";
import { noteServerDate, restoreServerClockOffset } from "../lib/serverClock";
import { tenantRouteRegistry } from "../navigation/route-registry";
import { environment } from "./env";
import { useHomeAccessWatch } from "./homeAccess";
import { linking } from "./navigation/linking";
import { navigationRef } from "./navigation/navigationRef";
import { RootNavigator } from "./navigation/RootNavigator";
import { CLIENT_NAME, refreshAccessToken } from "./session";

void SplashScreen.preventAutoHideAsync();
// The clock offset kept from the last API answer, for passes signed offline.
void restoreServerClockOffset().catch(() => undefined);
// Root / jailbreak check (TEN-217): decides offline signing and PIN unlock.
startDeviceIntegrityCheck();
// Receipt PDFs in the cache folder go with every wipe (TEN-106).
deleteCachedReceiptPdfsOnWipe();

/**
 * Root of the app: fonts, theme, error boundary, API client, app lock,
 * navigation.
 * The native splash stays up until Manrope and Space Grotesk are loaded.
 */
export function TenantApp() {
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
    // The root of every gesture (TEN-101): swipe-back, sheets, the QR pan.
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider scheme="light">
          {/* "Something went wrong" / "Restart" mounts everything below again. */}
          <RootErrorBoundary>
            <ApiProvider
              baseUrl={environment.apiUrl}
              clientName={CLIENT_NAME}
              refreshAccessToken={refreshAccessToken}
              getAdditionalHeaders={requestHeaders}
              onServerDate={noteServerDate}
            >
              <SessionFoundation />
              <DesignRouteProvider registry={tenantRouteRegistry}>
                {/* 04 · Unlock is drawn above the navigator, so the screen
                underneath is kept while the app is locked. */}
                <AppLockGate
                  renderLockScreen={() => <AppLock />}
                  renderPrivacyCover={() => <SplashArt />}
                >
                  <ToastProvider>
                    <AppToastBridge />
                    <ThemedNavigation />
                    {/* The one PIN sheet: any hook asks for it (lib/stepUp.ts). */}
                    <StepUpPinSheet />
                    {/* Once, on a rooted or jailbroken phone (TEN-217). */}
                    <DeviceIntegrityWarning />
                  </ToastProvider>
                </AppLockGate>
              </DesignRouteProvider>
            </ApiProvider>
          </RootErrorBoundary>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * Every request names the home it is about (`X-Tenancy-Id`) and the build
 * and install that send it (`X-App-Version`, `X-App-Platform`,
 * `X-Install-Id`). The API client adds `X-Trace-Id` itself.
 */
async function requestHeaders(): Promise<Record<string, string>> {
  const { activeTenancyId } = useSessionStore.getState();
  return {
    ...(await readClientHeaders()),
    ...(activeTenancyId ? { "X-Tenancy-Id": activeTenancyId } : {}),
  };
}

/** A persisted answer may be shown for 30 days (SYSTEM_DESIGN section 8). */
const PERSISTED_CACHE_MAXIMUM_AGE_MILLISECONDS = 30 * 24 * 60 * 60 * 1000;

/**
 * What runs for the whole app, signed in or not: connectivity (NetInfo
 * plus the two-failed-requests heuristic), the persisted query cache, the
 * global error handler with the supported-version check, the watch that
 * notices the active home leaving the account, and the revocation of a
 * session that was signed out without internet.
 */
function SessionFoundation() {
  const queryClient = useQueryClient();
  const isOnline = useIsOnline();
  // Connection and foreground state feed the queries from the first frame.
  useConnectivityWiring(queryClient, environment.apiUrl);
  useQueryCachePersistence({
    appVersion: RUNNING_APP_VERSION,
    maximumAgeMilliseconds: PERSISTED_CACHE_MAXIMUM_AGE_MILLISECONDS,
    shouldPersistQueryKey,
    redactPersistedData: redactPersistedQueryData,
  });
  useHomeAccessWatch();

  useEffect(() => {
    initializeAnalytics();
  }, []);

  useEffect(() => {
    // At start and on every reconnect (TEN-212).
    if (isOnline) {
      void sendPendingSessionRevocation({
        baseUrl: environment.apiUrl,
        clientName: CLIENT_NAME,
      }).catch(() => undefined);
    }
  }, [isOnline]);

  return <GlobalErrorHandling />;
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
      onReady={reportCurrentRoute}
      onStateChange={reportCurrentRoute}
    >
      <StatusBar style="dark" />
      <RootNavigator />
      {environment.designPreview ? <DesignRoutesButton /> : null}
    </NavigationContainer>
  );
}

/** A screen view per route change (route name only, no parameters); the crash context follows. */
function reportCurrentRoute(): void {
  const routeName = navigationRef.getCurrentRoute()?.name;
  trackScreenView(routeName);
  noteCrashRoute(routeName);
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
  root: { flex: 1 },
  routesButton: { position: "absolute", alignSelf: "center" },
});
