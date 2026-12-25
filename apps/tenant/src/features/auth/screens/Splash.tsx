// 01 · Splash (Splash.dc.html)
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useEffect, useRef } from "react";
import { Pressable, StyleSheet } from "react-native";
import { bootstrap } from "../../../app/bootstrap";
import { tenantNeedsOnboarding } from "../../../app/onboardingProgress";
import { copy } from "../../../copy/en";
import { SplashArt } from "../components/SplashArt";

/** The splash stays up at least this long, so it never flashes by. */
const MINIMUM_VISIBLE_MILLISECONDS = 600;

/**
 * Shown from cold start until the session is restored. It routes without a
 * tap: the root navigator swaps to sign-in, onboarding or the main app (under
 * the lock screen) when the session status leaves `booting`. A tap only
 * skips the minimum display time.
 */
export function Splash() {
  const apiClient = useApiClient();
  const skipMinimumWait = useRef<(() => void) | null>(null);
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current || useSessionStore.getState().status !== "booting") {
      return;
    }
    hasStarted.current = true;
    const minimumVisible = new Promise<void>((resolve) => {
      skipMinimumWait.current = resolve;
      setTimeout(resolve, MINIMUM_VISIBLE_MILLISECONDS);
    });
    void bootstrap(apiClient, tenantNeedsOnboarding, minimumVisible);
  }, [apiClient]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.splash.continueLabel}
      onPress={() => skipMinimumWait.current?.()}
      style={styles.fill}
    >
      <SplashArt />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
