// Not designed · Splash: the brand mark on Paper while the session is
// restored (SYSTEM_DESIGN 3.1, `Resolving`).
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useEffect, useRef } from "react";
import { Linking, Pressable, StyleSheet } from "react-native";
import { inviteCodeFromLink } from "../../../navigation/linking";
import { bootstrap } from "../../../shared/bootstrap/bootstrap";
import { createLandlordOnboardingPolicy } from "../../../shared/bootstrap/onboardingProgress";
import { usePendingInviteStore } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import { SplashArt } from "../components/SplashArt";

/** The splash stays up at least this long, so it never flashes by. */
const MINIMUM_VISIBLE_MILLISECONDS = 600;

/** An invite link that started the app is kept for the signed-out screens. */
async function holdInviteLink(): Promise<void> {
  try {
    const inviteCode = inviteCodeFromLink(
      (await Linking.getInitialURL()) ?? null,
    );
    if (inviteCode !== null) {
      usePendingInviteStore.getState().hold(inviteCode, "open");
    }
  } catch {
    // Without the link the app opens at sign-in; the code can be typed.
  }
}

/**
 * Shown from cold start until the session is restored. It routes without a
 * tap: the root navigator swaps to sign-in, set-up or the main app (under
 * the lock) when the session status leaves `booting`. A tap only skips the
 * minimum display time.
 */
export function SplashScreen() {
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
    void holdInviteLink().then(() =>
      bootstrap(
        apiClient,
        createLandlordOnboardingPolicy(apiClient),
        minimumVisible,
      ),
    );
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
