/**
 * What the heartbeat reports about the phone (SYSTEM_DESIGN section 19).
 *
 * The battery level needs a native module the app does not have yet; until
 * it does this returns `null` and the heartbeat, whose contract requires
 * `batteryPct`, is not sent.
 */
export function readBatteryPercent(): number | null {
  return null;
}
