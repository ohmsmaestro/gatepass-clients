import {
  ApiProvider,
  AppLockGate,
  DESIGN_ROUTE_INDEX_ROUTE_NAME,
  DesignRouteProvider,
  sendPendingSessionRevocation,
  useGatepassFonts,
} from "@gatepass/mobile-shell";
import {
  PushPermissionPrompt,
  checkDeviceIntegrity,
  readClientHeaders,
  useIsOnline,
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
import Constants from "expo-constants";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { PendingClosureSheet } from "./features/account";
import { AppLockScreen, SplashArt } from "./features/auth";
import { linking } from "./navigation/linking";
import { navigationRef } from "./navigation/navigationRef";
import { RootNavigator } from "./navigation/RootNavigator";
import { landlordRouteRegistry } from "./navigation/route-registry";
import { useAccessDeniedRecovery } from "./shared/access/useAccessDeniedRecovery";
import {
  initializeAnalytics,
  trackScreenView,
} from "./shared/analytics/analytics";
import { useApiErrorReporting } from "./shared/api/errorReporting";
import { shouldPersistQueryKey } from "./shared/api/keys";
import { useForcedUpdateWatch } from "./shared/appVersion/appVersion";
import {
  landlordProfileHeaders,
  useLandlordProfileId,
} from "./shared/api/landlordProfile";
import { environment } from "./shared/bootstrap/env";
import { CLIENT_NAME, refreshAccessToken } from "./shared/bootstrap/session";
import { useConnectivityWiring } from "./shared/connectivity/connectivity";
import { copy } from "./shared/copy/en";
import { usePushHandling } from "./shared/push/usePushHandling";
import { useRealtimeConnection } from "./shared/realtime/realtime";
import { STATE_KIT_GALLERY_ROUTE_NAME } from "./shared/states/StateKitGalleryScreen";
import { StepUpProvider } from "./shared/stepUp/StepUpProvider";
import { clearThumbnailCacheOnWipe } from "./shared/uploads/thumbnailCache";

void SplashScreen.preventAutoHideAsync();
// Root / jailbreak check (LND-245): the payout screen warns on its answer.
void checkDeviceIntegrity();
// Cached pictures leave the phone with the rest of the account's data.
clearThumbnailCacheOnWipe();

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
          getAdditionalHeaders={requestHeaders}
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
                  {/* A closure waiting on the account: keep it or sign out. */}
                  <PendingClosureSheet />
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
 * Every request names the landlord profile it acts for
 * (`X-Landlord-Profile-Id`; left off the account-closure calls, which are
 * about the person) and the build and install that send it
 * (`X-App-Version`, `X-App-Platform`, `X-Install-Id`). The API client adds
 * `X-Trace-Id` itself, the correlation header the platform reads (LND-108).
 */
async function requestHeaders(
  request: Request,
): Promise<Record<string, string>> {
  return {
    ...(await readClientHeaders()),
    ...landlordProfileHeaders(request.url),
  };
}

/** A persisted answer may be shown for 24 hours (SYSTEM_DESIGN section 10). */
const PERSISTED_CACHE_MAXIMUM_AGE_MILLISECONDS = 24 * 60 * 60 * 1000;
const RUNNING_APP_VERSION = Constants.expoConfig?.version ?? "0.0.0";

/**
 * Work that runs for the whole life of the app and draws nothing but the
 * notification pre-prompt: connectivity, the persisted query cache (per
 * user and landlord profile), push handling, the live connection (STOMP
 * invalidation hints), the count and report of failed requests, the re-gate after an
 * `ACCESS_DENIED`, the forced update (`426 APP_UPDATE_REQUIRED`) and the
 * revocation of a session that was signed out without internet.
 */
function AppServices() {
  const queryClient = useQueryClient();
  const isOnline = useIsOnline();
  const landlordProfileId = useLandlordProfileId();
  useConnectivityWiring(queryClient, environment.apiUrl);
  useQueryCachePersistence({
    appVersion: RUNNING_APP_VERSION,
    maximumAgeMilliseconds: PERSISTED_CACHE_MAXIMUM_AGE_MILLISECONDS,
    shouldPersistQueryKey,
    scope: landlordProfileId,
  });
  usePushHandling();
  useRealtimeConnection();
  useApiErrorReporting();
  useAccessDeniedRecovery();
  useForcedUpdateWatch();

  useEffect(() => {
    initializeAnalytics();
  }, []);

  useEffect(() => {
    if (isOnline) {
      void sendPendingSessionRevocation({
        baseUrl: environment.apiUrl,
        clientName: CLIENT_NAME,
      }).catch(() => undefined);
    }
  }, [isOnline]);

  return (
    <PushPermissionPrompt
      title={copy.push.prePromptTitle}
      body={copy.push.prePromptBody}
      allowLabel={copy.push.prePromptAllow}
      laterLabel={copy.common.notNow}
    />
  );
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

/** A screen view per route change (route name only, no parameters). */
function reportCurrentRoute(): void {
  trackScreenView(navigationRef.getCurrentRoute()?.name);
}

/**
 * Development only: opens the list of every route, or the state-kit
 * gallery (LND-115), from any screen.
 */
function DesignRoutesButton() {
  const safeAreaInsets = useSafeAreaInsets();
  const open = (routeName: string) => {
    if (navigationRef.isReady()) {
      navigationRef.navigate(routeName);
    }
  };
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
        onPress={() => open(DESIGN_ROUTE_INDEX_ROUTE_NAME)}
      />
      <Button
        label={copy.developer.statesButton}
        variant="secondary"
        dimension="medium"
        isBlock={false}
        onPress={() => open(STATE_KIT_GALLERY_ROUTE_NAME)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  routesButton: {
    position: "absolute",
    alignSelf: "center",
    flexDirection: "row",
    gap: 8,
  },
});
