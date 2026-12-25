import * as SecureStore from "expo-secure-store";

/**
 * Typed wrapper over the Keychain (iOS) and Keystore (Android).
 * Only small values live here: refresh token, device id, the PIN verifier
 * and counters, the last `/auth/me` snapshot and the device preferences.
 * Everything else belongs in the query cache or a persisted store.
 */
export const SECURE_STORAGE_KEYS = {
  refreshToken: "gatepass.refreshToken",
  deviceId: "gatepass.deviceId",
  pinAttemptCount: "gatepass.pinAttemptCount",
  pinLockedUntil: "gatepass.pinLockedUntil",
  pinVerifier: "gatepass.pinVerifier",
  cacheEncryptionKey: "gatepass.cacheEncryptionKey",
  sessionSnapshot: "gatepass.sessionSnapshot",
  devicePreferences: "gatepass.devicePreferences",
} as const;

export type SecureStorageKey = keyof typeof SECURE_STORAGE_KEYS;

/**
 * Keys that belong to the phone, not to the signed-in account. They survive
 * sign-out: the install id keeps the device recognised (no new-device code
 * on the next sign-in) and the preferences hold the remembered number.
 */
const DEVICE_SCOPED_KEYS: ReadonlySet<SecureStorageKey> = new Set([
  "deviceId",
  "devicePreferences",
]);

export interface SecureStorage {
  read(key: SecureStorageKey): Promise<string | null>;
  write(key: SecureStorageKey, value: string): Promise<void>;
  remove(key: SecureStorageKey): Promise<void>;
  /**
   * Removes every secret of the signed-in account; used on sign-out, remote
   * sign-out and account deletion. Device-scoped keys are kept.
   */
  clear(): Promise<void>;
}

const STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

export const secureStorage: SecureStorage = {
  read(key) {
    return SecureStore.getItemAsync(SECURE_STORAGE_KEYS[key], STORE_OPTIONS);
  },
  write(key, value) {
    return SecureStore.setItemAsync(
      SECURE_STORAGE_KEYS[key],
      value,
      STORE_OPTIONS,
    );
  },
  remove(key) {
    return SecureStore.deleteItemAsync(SECURE_STORAGE_KEYS[key], STORE_OPTIONS);
  },
  async clear() {
    const storageKeys = Object.keys(SECURE_STORAGE_KEYS) as SecureStorageKey[];
    await Promise.all(
      storageKeys
        .filter((storageKey) => !DEVICE_SCOPED_KEYS.has(storageKey))
        .map((storageKey) => secureStorage.remove(storageKey)),
    );
  },
};

/** In-memory stand-in for tests and Storybook. */
export function createMemorySecureStorage(): SecureStorage {
  const storedValues = new Map<SecureStorageKey, string>();
  return {
    async read(key) {
      return storedValues.get(key) ?? null;
    },
    async write(key, value) {
      storedValues.set(key, value);
    },
    async remove(key) {
      storedValues.delete(key);
    },
    async clear() {
      for (const storageKey of [...storedValues.keys()]) {
        if (!DEVICE_SCOPED_KEYS.has(storageKey)) {
          storedValues.delete(storageKey);
        }
      }
    },
  };
}
