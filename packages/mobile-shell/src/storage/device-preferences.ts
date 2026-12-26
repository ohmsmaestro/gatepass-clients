import { create } from "zustand";
import { type SecureStorage, secureStorage } from "./secure-storage";

/**
 * What the phone remembers between accounts and across sign-out. Nothing
 * here is a secret: it decides the first screen and prefills sign-in.
 */
export interface DevicePreferences {
  /** False until the welcome screen has been shown once. */
  firstLaunchDone: boolean;
  /** E.164 number of the last account that signed in on this phone. */
  rememberedPhone: string | null;
  /** "House 12, Palm Estate", shown under "Welcome back". */
  lastHomeLabel: string | null;
  /** Accounts that have already seen the first-run coach on this phone. */
  firstRunSeenUserIds: string[];
  /** "Lock app when I leave it" (tenant 52): lock after a minute away. On unless switched off. */
  lockOnLeave: boolean;
  /** "Hide balances on home" (tenant 52): amounts are masked until tapped. */
  hideBalances: boolean;
  /**
   * True once the warning about a rooted or jailbroken phone has been
   * shown on this phone (tenant SYSTEM_DESIGN section 12: "warns once").
   */
  deviceIntegrityWarningSeen: boolean;
  /**
   * Tenant app: the account whose deletion was requested from this phone,
   * and when the platform will carry it out (ISO time, `null` when it did
   * not say). Kept across the sign-out that follows the request, so a
   * sign-in during the grace period can offer to keep the account.
   */
  pendingAccountDeletion: {
    userId: string;
    scheduledFor: string | null;
  } | null;
}

const DEFAULT_DEVICE_PREFERENCES: DevicePreferences = {
  firstLaunchDone: false,
  rememberedPhone: null,
  lastHomeLabel: null,
  firstRunSeenUserIds: [],
  lockOnLeave: true,
  hideBalances: false,
  deviceIntegrityWarningSeen: false,
  pendingAccountDeletion: null,
};

interface DevicePreferencesStore extends DevicePreferences {
  isHydrated: boolean;
  /** Reads the stored preferences once at start-up. */
  hydrate: () => Promise<void>;
  update: (changes: Partial<DevicePreferences>) => Promise<void>;
  markFirstRunSeen: (userId: string) => Promise<void>;
  /** "Not you? Sign out": forgets the remembered number and home. */
  forgetAccount: () => Promise<void>;
}

function readStoredPreferences(storedText: string | null): DevicePreferences {
  if (storedText === null) {
    return DEFAULT_DEVICE_PREFERENCES;
  }
  try {
    const storedValue: unknown = JSON.parse(storedText);
    if (typeof storedValue !== "object" || storedValue === null) {
      return DEFAULT_DEVICE_PREFERENCES;
    }
    return { ...DEFAULT_DEVICE_PREFERENCES, ...storedValue };
  } catch {
    return DEFAULT_DEVICE_PREFERENCES;
  }
}

export function createDevicePreferencesStore(
  storage: SecureStorage = secureStorage,
) {
  return create<DevicePreferencesStore>()((setState, getState) => {
    async function persist(changes: Partial<DevicePreferences>) {
      setState(changes);
      const currentState = getState();
      const preferences: DevicePreferences = {
        firstLaunchDone: currentState.firstLaunchDone,
        rememberedPhone: currentState.rememberedPhone,
        lastHomeLabel: currentState.lastHomeLabel,
        firstRunSeenUserIds: currentState.firstRunSeenUserIds,
        lockOnLeave: currentState.lockOnLeave,
        hideBalances: currentState.hideBalances,
        deviceIntegrityWarningSeen: currentState.deviceIntegrityWarningSeen,
        pendingAccountDeletion: currentState.pendingAccountDeletion,
      };
      await storage.write("devicePreferences", JSON.stringify(preferences));
    }

    return {
      ...DEFAULT_DEVICE_PREFERENCES,
      isHydrated: false,

      async hydrate() {
        if (getState().isHydrated) {
          return;
        }
        const storedText = await storage.read("devicePreferences");
        setState({ ...readStoredPreferences(storedText), isHydrated: true });
      },

      update: persist,

      markFirstRunSeen(userId) {
        const seenUserIds = getState().firstRunSeenUserIds;
        return seenUserIds.includes(userId)
          ? Promise.resolve()
          : persist({ firstRunSeenUserIds: [...seenUserIds, userId] });
      },

      forgetAccount() {
        return persist({ rememberedPhone: null, lastHomeLabel: null });
      },
    };
  });
}

/**
 * The app-wide device preferences.
 *
 * Kept in the secure store for now. The architecture places them in a plain
 * MMKV instance (`device`); they move there with the persisted query cache.
 */
export const useDevicePreferencesStore = createDevicePreferencesStore();
