import { create } from "zustand";
import type {
  EnrolledEstate,
  EnrolledGate,
} from "../data/repositories/metaRepository";

/**
 * - `booting`: keys and database are still being opened.
 * - `unenrolled`: no device token on this phone.
 * - `settingUp`: just linked; the first sync and the first PIN are in
 *   progress, so the setup stack stays up.
 * - `enrolled`: linked to a gate; guards can sign in.
 */
export type DeviceStatus = "booting" | "unenrolled" | "settingUp" | "enrolled";

/** Whether the last call to the platform got through. */
export type Connectivity = "unknown" | "online" | "offline";

interface DeviceStore {
  status: DeviceStatus;
  deviceId: string | null;
  estate: EnrolledEstate | null;
  gate: EnrolledGate | null;
  /** ISO-8601 time of the last successful sync. */
  lastSyncAt: string | null;
  connectivity: Connectivity;
  isSyncing: boolean;
  /** The phone's clock cannot be trusted near a window edge. */
  isClockInDoubt: boolean;
  /** Set when the platform revoked this phone; shown once on 67. */
  wasRevoked: boolean;
  update: (changes: Partial<Omit<DeviceStore, "update">>) => void;
}

/** A cache of the `meta` rows and the secure store: never the only copy. */
export const useDeviceStore = create<DeviceStore>()((setState) => ({
  status: "booting",
  deviceId: null,
  estate: null,
  gate: null,
  lastSyncAt: null,
  connectivity: "unknown",
  isSyncing: false,
  isClockInDoubt: false,
  wasRevoked: false,
  update: (changes) => setState(changes),
}));
