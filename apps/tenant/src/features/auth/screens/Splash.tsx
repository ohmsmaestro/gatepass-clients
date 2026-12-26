// 01 · Splash (Splash.dc.html)
import {
  useApiClient,
  useAppLockStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { useEffect, useRef } from "react";
import { StyleSheet } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { analytics } from "../../../lib/analytics";
import { useConnectivityStore } from "../../../lib/connectivity";
import { bootstrap } from "../../../app/bootstrap";
import { tenantNeedsOnboarding } from "../../../app/onboardingProgress";
import { copy } from "../../../copy/en";
import { SplashArt } from "../components/SplashArt";

/** The splash stays up at least this long, so it never flashes by. */
const MINIMUM_VISIBLE_MILLISECONDS = 600;

/**
 * Shown from cold start until the session is restored. It routes without a
 * tap: the root navigator swaps to sign-in, onboarding or the main app (under
 * the lock screen) when the session status leaves `booting`. A tap
 * ("Continue") forces the same routing at once: it skips the minimum
 * display time and stops waiting for the platform, so a returning user
 * goes on with the session kept on the phone.
 */
export function Splash() {
  const apiClient = useApiClient();
  const continueNow = useRef<(() => void) | null>(null);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current || useSessionStore.getState().status !== "booting") {
      return;
    }
    hasStarted.current = true;
    analytics.track("app_opened", {
      cold: true,
      // A stored session opens behind the lock screen (04).
      locked: useAppLockStore.getState().status === "locked",
      offline: !useConnectivityStore.getState().isOnline,
    });
    const continueRequested = new Promise<void>((resolve) => {
      continueNow.current = resolve;
    });
    const minimumVisible = Promise.race([
      continueRequested,
      new Promise<void>((resolve) => {
        setTimeout(resolve, MINIMUM_VISIBLE_MILLISECONDS);
      }),
    ]);
    void bootstrap(
      apiClient,
      tenantNeedsOnboarding,
      minimumVisible,
      continueRequested,
    );
  }, [apiClient]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.splash.continueLabel}
      onPress={() => continueNow.current?.()}
      style={styles.fill}
    >
      <SplashArt />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
