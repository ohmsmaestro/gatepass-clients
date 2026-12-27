import {
  DESIGN_ROUTE_INDEX_ROUTE_NAME,
  DesignRouteProvider,
  useGatepassFonts,
} from "@gatepass/mobile-shell";
import {
  AppText,
  Button,
  Screen,
  ThemeProvider,
  ToastProvider,
  useTheme,
} from "@gatepass/mobile-ui";
import { checkDeviceIntegrity } from "@gatepass/mobile-shell/device-integrity";
import {
  DefaultTheme,
  NavigationContainer,
  type Theme as NavigationTheme,
} from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { copy } from "../i18n/en";
import { guardRouteRegistry } from "../navigation/route-registry";
import { signOutGuard } from "../services/session/guardSession";
import { bootstrap } from "./bootstrap";
import { environment } from "./env";
import { navigationRef } from "./navigation/navigationRef";
import { RootNavigator } from "./navigation/RootNavigator";

void SplashScreen.preventAutoHideAsync();

type BootStatus = "starting" | "ready" | "failed";

/** Screens ask the platform once; a failed call falls back to the phone's own data. */
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false, refetchOnWindowFocus: false },
    mutations: { retry: false },
  },
});

/**
 * Root of the app: fonts, bootstrap, theme, navigation.
 * The native splash stays up until Manrope and Space Grotesk are loaded and
 * the device, session and lockout state have been read from the phone.
 */
export function GuardApp() {
  const { areFontsReady, error: fontError } = useGatepassFonts();
  const [bootStatus, setBootStatus] = useState<BootStatus>("starting");
  const canRender =
    (areFontsReady || fontError !== null) && bootStatus !== "starting";

  useEffect(() => {
    // Rooted-phone check, once per start: 70 warns and the heartbeat says so.
    void checkDeviceIntegrity();
    bootstrap().then(
      () => setBootStatus("ready"),
      () => setBootStatus("failed"),
    );
  }, []);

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
      <ThemeProvider scheme="guardDark">
        <QueryClientProvider client={queryClient}>
          <DesignRouteProvider registry={guardRouteRegistry}>
            <ToastProvider>
              {bootStatus === "failed" ? <BootFailed /> : <ThemedNavigation />}
            </ToastProvider>
          </DesignRouteProvider>
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/** The encrypted gate database could not be opened: nothing else can run. */
function BootFailed() {
  return (
    <Screen isScrollable={false} contentStyle={styles.bootFailed}>
      <StatusBar style="light" />
      <AppText variant="flowHeading" align="center" accessibilityRole="header">
        {copy.boot.failedHeading}
      </AppText>
      <AppText tone="secondary" align="center">
        {copy.boot.failedBody}
      </AppText>
    </Screen>
  );
}

function ThemedNavigation() {
  const theme = useTheme();
  const navigationTheme = useMemo<NavigationTheme>(
    () => ({
      ...DefaultTheme,
      dark: true,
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
      onUnhandledAction={(action) => {
        // Outside design preview only one stack is mounted. A placeholder
        // exit that leads back to the guard picker (99 "Back to sign-in",
        // menu "Sign out") is therefore a sign-out: the app state changes
        // and the sign-in stack replaces the shift stack.
        const payload: unknown = action.payload;
        const targetName =
          typeof payload === "object" && payload !== null && "name" in payload
            ? payload.name
            : null;
        if (targetName === "GuardLogin" || targetName === "SignInStack") {
          void signOutGuard();
        }
      }}
    >
      <StatusBar style="light" />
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
  bootFailed: { justifyContent: "center", gap: 14 },
});
