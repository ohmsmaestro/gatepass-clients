import {
  checkDeviceIntegrity,
  isDeviceCompromised,
  setLocalPinUnlockPolicy,
} from "@gatepass/mobile-shell/native";

/**
 * Root / jailbreak handling of the tenant app (SYSTEM_DESIGN section 12,
 * TEN-217). On a phone that looks rooted or jailbroken the app
 *   - warns once (`components/DeviceIntegrityWarning.tsx`),
 *   - does not sign passes offline (`offlinePassProblem` answers
 *     `DEVICE_COMPROMISED`), and
 *   - does not check the PIN on the phone: unlocking needs the platform's
 *     answer (`POST /auth/pin/verify`), which still works.
 * Detection is best effort (`expo-device`); nothing is reported anywhere.
 */
export function startDeviceIntegrityCheck(): void {
  setLocalPinUnlockPolicy(() => !isDeviceCompromised());
  void checkDeviceIntegrity();
}

/** Whether passes may be signed on this phone. Waits for the check. */
export async function canSignPassesOnThisDevice(): Promise<boolean> {
  return (await checkDeviceIntegrity()) !== "compromised";
}
