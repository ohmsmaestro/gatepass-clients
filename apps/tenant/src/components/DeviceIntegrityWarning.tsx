// Not designed · the one-time warning on a rooted or jailbroken phone (SYSTEM_DESIGN section 12, TEN-217)
import {
  useAppLockStore,
  useDevicePreferencesStore,
} from "@gatepass/mobile-shell";
import {
  DeviceIntegrityWarningSheet,
  useDeviceIntegrity,
} from "@gatepass/mobile-shell/native";
import { useEffect } from "react";
import { copy } from "../copy/en";

/**
 * Shown once per phone, the first time the app is open and unlocked after
 * the check found the phone rooted or jailbroken. "OK", a tap outside or
 * a drag down all count as seen. What is switched off stays off for as
 * long as the phone reads as compromised (`lib/deviceIntegrity.ts`).
 */
export function DeviceIntegrityWarning() {
  const integrity = useDeviceIntegrity();
  const arePreferencesReady = useDevicePreferencesStore(
    (preferences) => preferences.isHydrated,
  );
  const hasSeenWarning = useDevicePreferencesStore(
    (preferences) => preferences.deviceIntegrityWarningSeen,
  );
  const updatePreferences = useDevicePreferencesStore(
    (preferences) => preferences.update,
  );
  const lockStatus = useAppLockStore((appLock) => appLock.status);
  const isLockScreenUp = lockStatus === "locked" || lockStatus === "lockedOut";

  useEffect(() => {
    void useDevicePreferencesStore.getState().hydrate();
  }, []);

  return (
    <DeviceIntegrityWarningSheet
      isOpen={
        integrity === "compromised" &&
        arePreferencesReady &&
        !hasSeenWarning &&
        !isLockScreenUp
      }
      title={copy.deviceIntegrity.title}
      paragraphs={[copy.deviceIntegrity.body, copy.deviceIntegrity.switchedOff]}
      acknowledgeLabel={copy.deviceIntegrity.acknowledge}
      onAcknowledge={() => {
        void updatePreferences({ deviceIntegrityWarningSeen: true });
      }}
    />
  );
}
