import { type ReactNode, useEffect, useState } from "react";
import { AppState, type AppStateStatus, StyleSheet, View } from "react-native";
import { useSessionStore } from "../session/session-store";
import { useAppLockStore } from "./app-lock-store";

interface AppLockGateProps {
  /** The app: navigation container and everything under it. */
  children: ReactNode;
  /** The unlock screen, drawn above the app while it is locked. */
  renderLockScreen: () => ReactNode;
  /**
   * Branded cover drawn while the app is not in the foreground, so the app
   * switcher never shows account data.
   */
  renderPrivacyCover?: () => ReactNode;
}

/**
 * Draws the lock screen as an overlay above the navigator, not as a route:
 * the route underneath and any pending link survive the lock. Also feeds the
 * app-lock machine with background and foreground times.
 */
export function AppLockGate({
  children,
  renderLockScreen,
  renderPrivacyCover,
}: AppLockGateProps) {
  const lockStatus = useAppLockStore((lockState) => lockState.status);
  const hasSession = useSessionStore(
    (session) =>
      session.status === "signedIn" || session.status === "onboarding",
  );
  // The app is in the foreground when it mounts; later values come from
  // the listener below.
  const [appStateStatus, setAppStateStatus] =
    useState<AppStateStatus>("active");

  useEffect(() => {
    const subscription = AppState.addEventListener(
      "change",
      (nextAppStateStatus) => {
        setAppStateStatus(nextAppStateStatus);
        const sendLockEvent = useAppLockStore.getState().send;
        if (nextAppStateStatus === "background") {
          sendLockEvent({ type: "appBackgrounded", at: Date.now() });
        } else if (nextAppStateStatus === "active") {
          const now = Date.now();
          sendLockEvent({ type: "appForegrounded", at: now });
          sendLockEvent({ type: "lockoutElapsed", at: now });
        }
      },
    );
    return () => subscription.remove();
  }, []);

  const isLocked =
    hasSession && (lockStatus === "locked" || lockStatus === "lockedOut");
  const isCovered =
    hasSession && appStateStatus !== "active" && renderPrivacyCover;

  return (
    <View style={styles.fill}>
      <View
        style={styles.fill}
        // Nothing under the lock screen is reachable by touch or screen reader.
        pointerEvents={isLocked ? "none" : "auto"}
        accessibilityElementsHidden={isLocked}
        importantForAccessibility={isLocked ? "no-hide-descendants" : "auto"}
      >
        {children}
      </View>
      {isLocked ? (
        <View accessibilityViewIsModal style={StyleSheet.absoluteFill}>
          {renderLockScreen()}
        </View>
      ) : null}
      {isCovered ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {renderPrivacyCover()}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
