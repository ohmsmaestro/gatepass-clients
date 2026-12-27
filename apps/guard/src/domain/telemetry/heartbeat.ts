/**
 * The heartbeat body (SYSTEM_DESIGN section 19; contract
 * `GuardHeartbeatRequest`) and the battery rules that go with it. Pure: the
 * telemetry service reads the phone and the sync engine sends the result.
 */
export interface HeartbeatLockout {
  /** ISO-8601 time the lock was reached. */
  at: string;
  level: number;
  guardId?: string;
}

export interface HeartbeatInput {
  /** 0 to 1 as the battery API reports it; `null` when it cannot be read. */
  batteryLevel: number | null;
  isCharging: boolean | null;
  pendingEvents: number;
  cachedPassCount: number;
  cursor: string | null;
  /** The phone's own wall clock, epoch milliseconds. */
  deviceNowMilliseconds: number;
  guardId: string | null;
  /** Sent only when it has changed since the platform last took it. */
  pushToken: string | null;
  appVersion: string;
  isClockInDoubt: boolean;
  /** Whether the phone looks rooted; `null` while the check has no answer. */
  isRooted: boolean | null;
  /** PIN locks reached since the last heartbeat the platform accepted. */
  lockouts: readonly HeartbeatLockout[];
}

export interface HeartbeatBody {
  batteryPct: number;
  pendingEvents: number;
  cachedPassCount: number;
  cursor: string | null;
  deviceTime: string;
  guardId?: string;
  pushToken?: string;
  client: {
    appVersion: string;
    charging?: boolean;
    rooted?: boolean;
    clockDoubt: boolean;
  };
  lockouts?: HeartbeatLockout[];
}

/** 0–100, whole; `null` when the level is unknown (the API answers -1). */
export function batteryPercent(batteryLevel: number | null): number | null {
  if (
    batteryLevel === null ||
    !Number.isFinite(batteryLevel) ||
    batteryLevel < 0
  ) {
    return null;
  }
  return Math.min(100, Math.max(0, Math.round(batteryLevel * 100)));
}

/**
 * `null` when the battery cannot be read: the contract requires
 * `batteryPct`, so that heartbeat is skipped rather than sent with a guess.
 */
export function buildHeartbeat(input: HeartbeatInput): HeartbeatBody | null {
  const batteryPct = batteryPercent(input.batteryLevel);
  if (batteryPct === null) {
    return null;
  }
  return {
    batteryPct,
    pendingEvents: Math.max(0, input.pendingEvents),
    cachedPassCount: Math.max(0, input.cachedPassCount),
    cursor: input.cursor,
    deviceTime: new Date(input.deviceNowMilliseconds).toISOString(),
    ...(input.guardId === null ? {} : { guardId: input.guardId }),
    ...(input.pushToken === null ? {} : { pushToken: input.pushToken }),
    client: {
      appVersion: input.appVersion,
      ...(input.isCharging === null ? {} : { charging: input.isCharging }),
      ...(input.isRooted === null ? {} : { rooted: input.isRooted }),
      clockDoubt: input.isClockInDoubt,
    },
    ...(input.lockouts.length === 0 ? {} : { lockouts: [...input.lockouts] }),
  };
}

export const BATTERY_WARNING_PERCENT = 20;
export const BATTERY_CRITICAL_PERCENT = 10;

export type BatteryWarning = "low" | "critical" | null;

/** "Battery low. Plug this phone in." at 20 % and again at 10 %, never while charging. */
export function batteryWarning(
  batteryPct: number | null,
  isCharging: boolean | null,
): BatteryWarning {
  if (batteryPct === null || isCharging === true) {
    return null;
  }
  if (batteryPct <= BATTERY_CRITICAL_PERCENT) {
    return "critical";
  }
  return batteryPct <= BATTERY_WARNING_PERCENT ? "low" : null;
}

/** Photo uploads pause below 10 % unless the phone is charging (section 12). */
export function shouldPauseUploads(
  batteryPct: number | null,
  isCharging: boolean | null,
): boolean {
  return (
    batteryPct !== null &&
    batteryPct < BATTERY_CRITICAL_PERCENT &&
    isCharging !== true
  );
}
