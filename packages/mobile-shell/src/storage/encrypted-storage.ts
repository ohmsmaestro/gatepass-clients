import * as Crypto from "expo-crypto";
import {
  type MMKV,
  createMMKV,
  deleteMMKV,
  existsMMKV,
} from "react-native-mmkv";
import {
  type SecureStorageKey,
  addStorageWipeHandler,
  secureStorage,
} from "./secure-storage";

/**
 * The MMKV stores of the tenant and landlord apps (ADR-02).
 *
 * - `session`: preferences, pending payment and power pointers, receipts
 *   and tokens saved for reading offline.
 * - `query-cache`: the persisted TanStack Query cache.
 * - `offline`: the offline pass queue and the reserved gate codes.
 *
 * All three are encrypted (AES-256) with one key that is created on first
 * use and held in the Keychain / Keystore, never in MMKV. A wipe (sign-out,
 * remote sign-out, rejected refresh, deletion) deletes the three stores
 * and the key.
 */
export type EncryptedStoreName = "session" | "query-cache" | "offline";

const ENCRYPTED_STORE_NAMES: readonly EncryptedStoreName[] = [
  "session",
  "query-cache",
  "offline",
];

/** The plain store: nothing secret (the anonymous analytics id). */
const DEVICE_STORE_ID = "gatepass.device";

const ENCRYPTION_KEY_LENGTH = 32;
const KEY_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

function storeIdOf(storeName: EncryptedStoreName): string {
  return `gatepass.${storeName}`;
}

/** Text values under text keys; every store of the apps has this shape. */
export interface KeyValueStore {
  read(key: string): Promise<string | null>;
  write(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
  /** Every key the store holds. */
  keys(): Promise<string[]>;
  /** Bytes the store takes on disk. */
  size(): Promise<number>;
}

let encryptionKeyInProgress: Promise<string> | null = null;
const openStores = new Map<EncryptedStoreName, MMKV>();

/**
 * The key of the encrypted stores: 32 random characters, created once and
 * kept in the Keychain / Keystore.
 */
function readEncryptionKey(): Promise<string> {
  encryptionKeyInProgress ??= (async () => {
    const storedKey = await secureStorage.read("cacheEncryptionKey");
    if (storedKey !== null) {
      return storedKey;
    }
    // MMKV takes a 32-byte text key for AES-256: one character of a
    // 64-letter alphabet per random byte (192 bits of entropy).
    const newKey = Array.from(
      Crypto.getRandomBytes(ENCRYPTION_KEY_LENGTH),
      (randomByte) => KEY_ALPHABET[randomByte & 63],
    ).join("");
    // A store left behind by a wiped key cannot be read any more.
    for (const storeName of ENCRYPTED_STORE_NAMES) {
      if (existsMMKV(storeIdOf(storeName))) {
        deleteMMKV(storeIdOf(storeName));
      }
    }
    await secureStorage.write("cacheEncryptionKey", newKey);
    return newKey;
  })().catch((thrownValue: unknown) => {
    encryptionKeyInProgress = null;
    throw thrownValue;
  });
  return encryptionKeyInProgress;
}

async function openStore(storeName: EncryptedStoreName): Promise<MMKV> {
  const openedStore = openStores.get(storeName);
  if (openedStore) {
    return openedStore;
  }
  const encryptionKey = await readEncryptionKey();
  // Another caller may have opened it while the key was read.
  const storeOpenedMeanwhile = openStores.get(storeName);
  if (storeOpenedMeanwhile) {
    return storeOpenedMeanwhile;
  }
  const store = createMMKV({
    id: storeIdOf(storeName),
    encryptionKey,
    encryptionType: "AES-256",
  });
  openStores.set(storeName, store);
  return store;
}

/**
 * One of the encrypted stores. The store is opened on first use, so
 * importing this module costs nothing.
 *
 * ```ts
 * const sessionStore = encryptedStore("session");
 * await sessionStore.write("moneyState", JSON.stringify(moneyState));
 * ```
 */
export function encryptedStore(storeName: EncryptedStoreName): KeyValueStore {
  return {
    async read(key) {
      return (await openStore(storeName)).getString(key) ?? null;
    },
    async write(key, value) {
      (await openStore(storeName)).set(key, value);
    },
    async remove(key) {
      (await openStore(storeName)).remove(key);
    },
    async keys() {
      return (await openStore(storeName)).getAllKeys();
    },
    async size() {
      return (await openStore(storeName)).byteSize;
    },
  };
}

let deviceStore: MMKV | null = null;

/**
 * The plain `device` store. It survives sign-out and holds nothing that
 * identifies the user: today only the anonymous analytics id.
 */
export function plainDeviceStore(): Pick<
  KeyValueStore,
  "read" | "write" | "remove"
> {
  function open(): MMKV {
    deviceStore ??= createMMKV({ id: DEVICE_STORE_ID });
    return deviceStore;
  }
  return {
    async read(key) {
      return open().getString(key) ?? null;
    },
    async write(key, value) {
      open().set(key, value);
    },
    async remove(key) {
      open().remove(key);
    },
  };
}

/**
 * Reads a value that an earlier build kept in the Keychain / Keystore:
 * the encrypted store answers when it has the value; otherwise the old
 * copy is moved over and removed from the secure store.
 */
export async function readMovingFromSecureStorage(
  store: KeyValueStore,
  key: string,
  legacyKey: SecureStorageKey,
): Promise<string | null> {
  const storedValue = await store.read(key);
  if (storedValue !== null) {
    return storedValue;
  }
  const legacyValue = await secureStorage.read(legacyKey);
  if (legacyValue === null) {
    return null;
  }
  await store.write(key, legacyValue);
  await secureStorage.remove(legacyKey);
  return legacyValue;
}

/**
 * Deletes the three encrypted stores. The secure store runs this as part
 * of its own `clear()`, which then removes the key.
 */
export function deleteEncryptedStores(): void {
  for (const storeName of ENCRYPTED_STORE_NAMES) {
    const openedStore = openStores.get(storeName);
    openedStore?.clearAll();
    openStores.delete(storeName);
    if (existsMMKV(storeIdOf(storeName))) {
      deleteMMKV(storeIdOf(storeName));
    }
  }
  encryptionKeyInProgress = null;
}

addStorageWipeHandler(deleteEncryptedStores);
