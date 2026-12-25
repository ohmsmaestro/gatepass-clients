import * as SecureStore from "expo-secure-store";

/**
 * Typed wrapper over the Keychain (iOS) and Keystore (Android).
 * Only small values live here: refresh token, device id, the PIN verifier
 * and counters, the last `/auth/me` snapshot, the device preferences and
 * the tenant app's pass-signing key, offline pass queue, payment pointers
 * and the receipts and tokens saved for reading offline.
 * Everything else belongs in the query cache or a persisted store.
 */
export const SECURE_STORAGE_KEYS = {
  refreshToken: "gatepass.refreshToken",
  deviceId: "gatepass.deviceId",
  pinAttemptCount: "gatepass.pinAttemptCount",
  pinLockedUntil: "gatepass.pinLockedUntil",
  pinVerifier: "gatepass.pinVerifier",
  /** Tenant app: the Ed25519 pass-signing key of this phone, its key id and expiry. */
  passSigningKey: "gatepass.passSigningKey",
  /**
   * Tenant app: what the phone needs to sign a pass without internet (the
   * reserved gate codes and the token claims of the home).
   */
  offlinePassContext: "gatepass.offlinePassContext",
  /**
   * Tenant app: the passes made without internet that the platform has not
   * stored yet, one per slot (at most 10; a slot stays well under the 2 KB
   * the Keychain takes for one value).
   */
  offlinePassSlot0: "gatepass.offlinePassSlot0",
  offlinePassSlot1: "gatepass.offlinePassSlot1",
  offlinePassSlot2: "gatepass.offlinePassSlot2",
  offlinePassSlot3: "gatepass.offlinePassSlot3",
  offlinePassSlot4: "gatepass.offlinePassSlot4",
  offlinePassSlot5: "gatepass.offlinePassSlot5",
  offlinePassSlot6: "gatepass.offlinePassSlot6",
  offlinePassSlot7: "gatepass.offlinePassSlot7",
  offlinePassSlot8: "gatepass.offlinePassSlot8",
  offlinePassSlot9: "gatepass.offlinePassSlot9",
  /**
   * Tenant app: the payment and the power purchase that are still under
   * way (ids only), the last payment method and the waitlist note.
   */
  tenantMoneyState: "gatepass.tenantMoneyState",
  /**
   * Tenant app: the receipts the user has opened, kept for reading without
   * internet, one per slot (the newest six; a receipt stays under 2 KB).
   */
  savedReceiptSlot0: "gatepass.savedReceiptSlot0",
  savedReceiptSlot1: "gatepass.savedReceiptSlot1",
  savedReceiptSlot2: "gatepass.savedReceiptSlot2",
  savedReceiptSlot3: "gatepass.savedReceiptSlot3",
  savedReceiptSlot4: "gatepass.savedReceiptSlot4",
  savedReceiptSlot5: "gatepass.savedReceiptSlot5",
  /** Tenant app: the last delivered electricity tokens, for reading without internet. */
  savedPowerTokens: "gatepass.savedPowerTokens",
  /** Milliseconds the platform's clock is ahead of the phone's, last seen. */
  serverClockOffset: "gatepass.serverClockOffset",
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
