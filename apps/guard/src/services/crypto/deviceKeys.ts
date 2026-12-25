import * as SecureStore from "expo-secure-store";

/**
 * The phone's secrets (SYSTEM_DESIGN section 3). Each value is encrypted by
 * a key held in the Android Keystore through `expo-secure-store`; nothing
 * here is ever written unwrapped. `modules/gate-keystore` (GRD-110) replaces
 * the storage behind this interface with its own non-exportable key.
 */
export interface DeviceSecrets {
  /** Opaque bearer for every `Device`-auth call. */
  deviceToken: string;
  /** Ed25519 key pair of this enrolment, base64url. */
  devicePublicKey: string;
  devicePrivateKey: string;
  /** 256-bit keys, hexadecimal. */
  databaseKey: string;
  fileKey: string;
}

/** Delivered only at enrolment; needed later by calls without data and SOS. */
export interface EnrolmentSecrets {
  bridgeNumber: string;
  bridgeDeviceCode: string;
  sosSmsNumber: string;
  sosSmsSecret: string;
}

const STORAGE_KEYS = {
  deviceSecrets: "gatepass.guard.deviceSecrets",
  enrolmentSecrets: "gatepass.guard.enrolmentSecrets",
  guardToken: "gatepass.guard.guardToken",
} as const;

const STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

async function readJson<Value>(storageKey: string): Promise<Value | null> {
  const storedText = await SecureStore.getItemAsync(storageKey, STORE_OPTIONS);
  if (storedText === null) {
    return null;
  }
  try {
    return JSON.parse(storedText) as Value;
  } catch {
    return null;
  }
}

export const deviceKeyStore = {
  readDeviceSecrets(): Promise<DeviceSecrets | null> {
    return readJson<DeviceSecrets>(STORAGE_KEYS.deviceSecrets);
  },

  async writeEnrolment(
    deviceSecrets: DeviceSecrets,
    enrolmentSecrets: EnrolmentSecrets,
  ): Promise<void> {
    await SecureStore.setItemAsync(
      STORAGE_KEYS.enrolmentSecrets,
      JSON.stringify(enrolmentSecrets),
      STORE_OPTIONS,
    );
    await SecureStore.setItemAsync(
      STORAGE_KEYS.deviceSecrets,
      JSON.stringify(deviceSecrets),
      STORE_OPTIONS,
    );
  },

  readEnrolmentSecrets(): Promise<EnrolmentSecrets | null> {
    return readJson<EnrolmentSecrets>(STORAGE_KEYS.enrolmentSecrets);
  },

  /** The guard session token: a wrapped copy for crash recovery. */
  readGuardToken(): Promise<string | null> {
    return SecureStore.getItemAsync(STORAGE_KEYS.guardToken, STORE_OPTIONS);
  },

  writeGuardToken(guardToken: string): Promise<void> {
    return SecureStore.setItemAsync(
      STORAGE_KEYS.guardToken,
      guardToken,
      STORE_OPTIONS,
    );
  },

  clearGuardToken(): Promise<void> {
    return SecureStore.deleteItemAsync(STORAGE_KEYS.guardToken, STORE_OPTIONS);
  },

  /** Wipe: every wrapped secret of this enrolment. */
  async wipeAll(): Promise<void> {
    await Promise.all(
      Object.values(STORAGE_KEYS).map((storageKey) =>
        SecureStore.deleteItemAsync(storageKey, STORE_OPTIONS),
      ),
    );
  },
};
