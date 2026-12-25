// Not designed · Splash: the brand mark on Paper while the session is
// restored (SYSTEM_DESIGN 3.1, `Resolving`).
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useEffect, useRef } from "react";
import { Linking, Pressable, StyleSheet } from "react-native";
import { inviteCodeFromLink } from "../../../navigation/linking";
import { navigationRef } from "../../../navigation/navigationRef";
import { bootstrap } from "../../../shared/bootstrap/bootstrap";
import { createLandlordOnboardingPolicy } from "../../../shared/bootstrap/onboardingProgress";
import { usePendingInviteStore } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import { SplashArt } from "../components/SplashArt";

/** The splash stays up at least this long, so it never flashes by. */
const MINIMUM_VISIBLE_MILLISECONDS = 600;

/** How often, and how long, the held invite waits for the session's screens. */
const HELD_INVITE_ATTEMPTS = 20;
const HELD_INVITE_RETRY_MILLISECONDS = 50;

/**
 * An invite link that started the app is kept until the first screens are
 * up: sign-in opens it for a signed-out user, `openHeldInviteInSession`
 * for a restored session.
 */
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
 * The restored session is signed in: the held invite opens as 103 above
 * the main app (or above the set-up step), where "Accept invite" acts on
 * the current account (TICKETS LND-137). It waits for the root navigator
 * to swap from the splash. An account with no landlord access has no
 * invite screen; its invite stays held for the sign-in screen.
 */
function openHeldInviteInSession(attemptsLeft = HELD_INVITE_ATTEMPTS): void {
  const pendingInvite = usePendingInviteStore.getState();
  if (pendingInvite.inviteCode === null || pendingInvite.intent !== "open") {
    return;
  }
  const rootRouteNames = navigationRef.isReady()
    ? navigationRef.getRootState()?.routeNames
    : undefined;
  if (!rootRouteNames?.includes("RegistrationStack")) {
    if (attemptsLeft > 0) {
      setTimeout(
        () => openHeldInviteInSession(attemptsLeft - 1),
        HELD_INVITE_RETRY_MILLISECONDS,
      );
    }
    return;
  }
  const inviteCode = pendingInvite.inviteCode;
  pendingInvite.clear();
  navigationRef.navigate("RegistrationStack", {
    screen: "InviteLanding",
    params: { code: inviteCode },
  });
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
    void holdInviteLink()
      .then(() =>
        bootstrap(
          apiClient,
          createLandlordOnboardingPolicy(apiClient),
          minimumVisible,
        ),
      )
      .then((restoredStatus) => {
        if (restoredStatus === "signedIn" || restoredStatus === "onboarding") {
          // After the first frame, so the main app is under the invite.
          setTimeout(openHeldInviteInSession, 0);
        }
      });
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
