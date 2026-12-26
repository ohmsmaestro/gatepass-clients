import * as Device from "expo-device";
import { create } from "zustand";

/**
 * Whether the phone looks rooted (Android) or jailbroken (iOS).
 *
 * Best effort: `expo-device` looks for the usual traces (a `su` binary,
 * test keys, the Cydia paths, a writable system folder). A phone that
 * hides them reads as `intact`, and the check itself can fail, which
 * reads as `unknown`. Nothing is sent anywhere; the answer only decides
 * what the app warns about and switches off on this phone.
 */
export type DeviceIntegrity = "unknown" | "intact" | "compromised";

interface DeviceIntegrityState {
  integrity: DeviceIntegrity;
}

const useDeviceIntegrityStore = create<DeviceIntegrityState>()(() => ({
  integrity: "unknown",
}));

let integrityCheckInProgress: Promise<DeviceIntegrity> | null = null;

/**
 * Runs the check once per app start and keeps the answer. Call it while
 * the app starts; later calls answer with the same result.
 */
export function checkDeviceIntegrity(): Promise<DeviceIntegrity> {
  integrityCheckInProgress ??= Device.isRootedExperimentalAsync()
    .then(
      (isRooted): DeviceIntegrity => (isRooted ? "compromised" : "intact"),
      (): DeviceIntegrity => "unknown",
    )
    .then((integrity) => {
      useDeviceIntegrityStore.setState({ integrity });
      return integrity;
    });
  return integrityCheckInProgress;
}

/**
 * The last answer, without waiting: false until the check has found the
 * phone rooted or jailbroken.
 */
export function isDeviceCompromised(): boolean {
  return useDeviceIntegrityStore.getState().integrity === "compromised";
}

/** The answer as state: a screen re-renders when the check finishes. */
export function useDeviceIntegrity(): DeviceIntegrity {
  return useDeviceIntegrityStore((state) => state.integrity);
}
