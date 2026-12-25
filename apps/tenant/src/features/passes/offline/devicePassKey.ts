import type { GatepassApiClient } from "@gatepass/api-client";
import { secureStorage } from "@gatepass/mobile-shell";
import { ed25519 } from "@noble/curves/ed25519.js";
import { bytesToHex, hexToBytes } from "@noble/curves/utils.js";
import * as Crypto from "expo-crypto";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The phone's Ed25519 pass-signing key (SYSTEM_DESIGN section 12; TEN-132,
 * TEN-133, TEN-153). The private key is generated on the phone and never
 * leaves the Keychain / Keystore; the public key is registered with
 * `PUT /auth/devices/current/pass-key`, which answers the key id (`kid`)
 * that offline pass tokens carry and the key's expiry.
 *
 * The key is erased with the rest of the secure store on sign-out, remote
 * sign-out and account deletion (`secureStorage.clear()`).
 */
const SECRET_KEY_BYTE_COUNT = 32;
/** Renewed silently once less than this much validity remains. */
const RENEW_BEFORE_EXPIRY_MILLISECONDS = 7 * 24 * 60 * 60 * 1000;
/**
 * X.509 `SubjectPublicKeyInfo` header of an Ed25519 key (RFC 8410). The
 * platform accepts the raw 32-byte key or this 44-byte encoding; the
 * contract example uses the encoding.
 */
const ED25519_PUBLIC_KEY_HEADER = new Uint8Array([
  0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x03, 0x21, 0x00,
]);
const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

interface StoredPassKey {
  secretKeyHex: string;
  /** Set once the platform has registered the public key. */
  keyIdentifier?: string;
  /** ISO-8601 instant until which the registration is valid. */
  validUntil?: string;
}

/** What the rest of the app may know about the key: never the private part. */
export interface DevicePassKeyStatus {
  keyIdentifier: string;
  validUntil: string;
}

/** Standard base64 with padding; Hermes has no `Buffer`. */
function bytesToBase64(bytes: Uint8Array): string {
  let encoded = "";
  for (let position = 0; position < bytes.length; position += 3) {
    const firstByte = bytes[position] ?? 0;
    const secondByte = bytes[position + 1];
    const thirdByte = bytes[position + 2];
    const triple =
      (firstByte << 16) | ((secondByte ?? 0) << 8) | (thirdByte ?? 0);
    encoded += BASE64_ALPHABET[(triple >> 18) & 63];
    encoded += BASE64_ALPHABET[(triple >> 12) & 63];
    encoded +=
      secondByte === undefined ? "=" : BASE64_ALPHABET[(triple >> 6) & 63];
    encoded += thirdByte === undefined ? "=" : BASE64_ALPHABET[triple & 63];
  }
  return encoded;
}

function encodedPublicKey(secretKey: Uint8Array): string {
  const publicKey = ed25519.getPublicKey(secretKey);
  const encodedKey = new Uint8Array(
    ED25519_PUBLIC_KEY_HEADER.length + publicKey.length,
  );
  encodedKey.set(ED25519_PUBLIC_KEY_HEADER, 0);
  encodedKey.set(publicKey, ED25519_PUBLIC_KEY_HEADER.length);
  return bytesToBase64(encodedKey);
}

async function readStoredPassKey(): Promise<StoredPassKey | null> {
  const storedText = await secureStorage.read("passSigningKey");
  if (storedText === null) {
    return null;
  }
  try {
    const storedValue = JSON.parse(storedText) as Partial<StoredPassKey>;
    if (
      typeof storedValue.secretKeyHex !== "string" ||
      storedValue.secretKeyHex.length !== SECRET_KEY_BYTE_COUNT * 2
    ) {
      return null;
    }
    return {
      secretKeyHex: storedValue.secretKeyHex,
      keyIdentifier:
        typeof storedValue.keyIdentifier === "string"
          ? storedValue.keyIdentifier
          : undefined,
      validUntil:
        typeof storedValue.validUntil === "string"
          ? storedValue.validUntil
          : undefined,
    };
  } catch {
    return null;
  }
}

function writeStoredPassKey(passKey: StoredPassKey): Promise<void> {
  return secureStorage.write("passSigningKey", JSON.stringify(passKey));
}

/**
 * The key pair of this phone, generated on first use. Random bytes come
 * from the OS generator (`expo-crypto`), not from JavaScript.
 */
async function readOrCreatePassKey(): Promise<StoredPassKey> {
  const storedPassKey = await readStoredPassKey();
  if (storedPassKey !== null) {
    return storedPassKey;
  }
  const secretKey = await Crypto.getRandomBytesAsync(SECRET_KEY_BYTE_COUNT);
  const newPassKey: StoredPassKey = { secretKeyHex: bytesToHex(secretKey) };
  await writeStoredPassKey(newPassKey);
  return newPassKey;
}

function needsRegistration(passKey: StoredPassKey, now: number): boolean {
  if (passKey.keyIdentifier === undefined || passKey.validUntil === undefined) {
    return true;
  }
  const validUntil = Date.parse(passKey.validUntil);
  return (
    Number.isNaN(validUntil) ||
    validUntil - now < RENEW_BEFORE_EXPIRY_MILLISECONDS
  );
}

/** Generates the key pair when the phone has none. Never talks to the platform. */
export async function prepareDevicePassKey(): Promise<void> {
  await readOrCreatePassKey();
}

/**
 * Makes sure this phone has a pass-signing key the platform knows:
 * generates the pair if needed and registers the public key when it was
 * never registered or expires within 7 days. The request acts in the
 * active home (`X-Tenancy-Id`), so the caller must hold the Passes
 * permission there; without it the platform answers `ACCESS_DENIED`.
 * `isForced` is for a phone whose signature the platform refused.
 */
export async function ensureDevicePassKey(
  apiClient: GatepassApiClient,
  options?: {
    /** Registers again even when the stored registration looks valid. */
    isForced?: boolean;
  },
): Promise<DevicePassKeyStatus> {
  const passKey = await readOrCreatePassKey();
  if (
    options?.isForced !== true &&
    !needsRegistration(passKey, Date.now()) &&
    passKey.keyIdentifier !== undefined &&
    passKey.validUntil !== undefined
  ) {
    return {
      keyIdentifier: passKey.keyIdentifier,
      validUntil: passKey.validUntil,
    };
  }
  const { data: registration } = await apiClient.PUT(
    "/auth/devices/current/pass-key",
    {
      params: { header: tenancyHeader() },
      body: { publicKey: encodedPublicKey(hexToBytes(passKey.secretKeyHex)) },
    },
  );
  if (!registration) {
    throw new Error("The pass key answer was empty.");
  }
  await writeStoredPassKey({
    secretKeyHex: passKey.secretKeyHex,
    keyIdentifier: registration.kid,
    validUntil: registration.validUntil,
  });
  return {
    keyIdentifier: registration.kid,
    validUntil: registration.validUntil,
  };
}

/** The registered key id and expiry, or `null` while the key is not registered. */
export async function readDevicePassKeyStatus(): Promise<DevicePassKeyStatus | null> {
  const passKey = await readStoredPassKey();
  if (
    passKey === null ||
    passKey.keyIdentifier === undefined ||
    passKey.validUntil === undefined
  ) {
    return null;
  }
  return { keyIdentifier: passKey.keyIdentifier, validUntil: passKey.validUntil };
}

/**
 * Signs bytes with the device key; the signature is 64 bytes. Used by the
 * offline pass signer (TEN-153) for the `GP1.<payload>` text of a token.
 */
export async function signWithDevicePassKey(
  message: Uint8Array,
): Promise<Uint8Array> {
  const passKey = await readOrCreatePassKey();
  return ed25519.sign(message, hexToBytes(passKey.secretKeyHex));
}

/** Destroys the key: household removal or tenancy end (sign-out clears the whole store). */
export function destroyDevicePassKey(): Promise<void> {
  return secureStorage.remove("passSigningKey");
}
