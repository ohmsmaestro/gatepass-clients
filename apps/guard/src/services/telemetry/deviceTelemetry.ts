import {
  type DeviceIntegrity,
  checkDeviceIntegrity,
} from "@gatepass/mobile-shell/device-integrity";
import * as Battery from "expo-battery";
import { create } from "zustand";
import {
  type BatteryWarning,
  batteryPercent,
  batteryWarning,
} from "../../domain/telemetry/heartbeat";

/**
 * What the heartbeat reports about the phone (SYSTEM_DESIGN section 19):
 * the battery level and whether it is charging, from `expo-battery`, and
 * whether the phone looks rooted, from the check the other apps share
 * (`expo-device`, best effort; GRD-184).
 *
 * Free storage, lock-task mode and the network type need native modules
 * the app does not have yet (`modules/`), so the heartbeat leaves those
 * optional fields out rather than guessing them.
 */
export interface BatteryReading {
  /** 0 to 1; `null` when the phone does not say. */
  level: number | null;
  isCharging: boolean | null;
}

interface BatteryStore {
  batteryPct: number | null;
  isCharging: boolean | null;
  /** "Battery low. Plug this phone in." at 20 % and 10 %. */
  warning: BatteryWarning;
  update: (changes: Partial<Omit<BatteryStore, "update">>) => void;
}

/** The last battery reading, for the low-battery banner and the upload policy. */
export const useBatteryStore = create<BatteryStore>()((setState) => ({
  batteryPct: null,
  isCharging: null,
  warning: null,
  update: (changes) => setState(changes),
}));

function isChargingState(batteryState: Battery.BatteryState): boolean | null {
  switch (batteryState) {
    case Battery.BatteryState.CHARGING:
    case Battery.BatteryState.FULL:
      return true;
    case Battery.BatteryState.UNPLUGGED:
      return false;
    default:
      return null;
  }
}

/** Reads the battery now. Never throws: an unreadable battery is `null`. */
export async function readBattery(): Promise<BatteryReading> {
  let reading: BatteryReading = { level: null, isCharging: null };
  try {
    const [level, batteryState] = await Promise.all([
      Battery.getBatteryLevelAsync(),
      Battery.getBatteryStateAsync(),
    ]);
    reading = {
      level: level >= 0 ? level : null,
      isCharging: isChargingState(batteryState),
    };
  } catch {
    // No battery module (a plain bundle) or no battery: nothing to report.
  }
  const batteryPct = batteryPercent(reading.level);
  useBatteryStore.getState().update({
    batteryPct,
    isCharging: reading.isCharging,
    warning: batteryWarning(batteryPct, reading.isCharging),
  });
  return reading;
}

let levelSubscription: { remove(): void } | null = null;
let stateSubscription: { remove(): void } | null = null;

/** Keeps the battery store fresh between heartbeats. Safe to call again. */
export function startBatteryWatch(): void {
  void readBattery();
  try {
    levelSubscription ??= Battery.addBatteryLevelListener(() => {
      void readBattery();
    });
    stateSubscription ??= Battery.addBatteryStateListener(() => {
      void readBattery();
    });
  } catch {
    // The heartbeat still reads the battery once a minute.
  }
}

export function stopBatteryWatch(): void {
  levelSubscription?.remove();
  stateSubscription?.remove();
  levelSubscription = null;
  stateSubscription = null;
}

/**
 * The heartbeat's `rooted`: true or false once the shared check has
 * answered, `null` (left out) while it has not or when it failed.
 */
export function rootedReading(integrity: DeviceIntegrity): boolean | null {
  return integrity === "unknown" ? null : integrity === "compromised";
}

/** Runs the rooted-phone check (once per app start) and answers `rooted`. */
export async function readIsRooted(): Promise<boolean | null> {
  return rootedReading(await checkDeviceIntegrity());
}
