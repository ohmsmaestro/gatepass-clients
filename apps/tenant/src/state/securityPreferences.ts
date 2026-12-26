import { analytics } from "../lib/analytics";
import {
  useAppLockStore,
  useDevicePreferencesStore,
} from "@gatepass/mobile-shell";

/**
 * The two switches of 52 · Password & security (Security.dc.html) that are
 * kept on the phone: "Lock app when I leave it" (on unless switched off)
 * and "Hide balances on home" (off unless switched on). They live with the
 * device preferences, so they survive sign-out.
 */
export function useSecurityPreferences() {
  const lockOnLeave = useDevicePreferencesStore(
    (preferences) => preferences.lockOnLeave,
  );
  const hideBalances = useDevicePreferencesStore(
    (preferences) => preferences.hideBalances,
  );
  const update = useDevicePreferencesStore((preferences) => preferences.update);
  return {
    lockOnLeave,
    hideBalances,
    setLockOnLeave: (isOn: boolean) => {
      analytics.track("security_pref_changed", { pref: "lock_on_leave" });
      void update({ lockOnLeave: isOn });
    },
    setHideBalances: (isOn: boolean) => {
      analytics.track("security_pref_changed", { pref: "hide_balances" });
      void update({ hideBalances: isOn });
    },
  };
}

/** Whether Home masks its amounts until they are tapped. */
export function useHideBalances(): boolean {
  return useDevicePreferencesStore((preferences) => preferences.hideBalances);
}

// With "Lock app when I leave it" off, the time the app went to the
// background is forgotten at once, so returning never counts as a minute
// away. A cold start still locks: that rule is not a preference.
useAppLockStore.subscribe((lockState) => {
  if (
    lockState.backgroundedAt !== null &&
    !useDevicePreferencesStore.getState().lockOnLeave
  ) {
    useAppLockStore.setState({ backgroundedAt: null });
  }
});
