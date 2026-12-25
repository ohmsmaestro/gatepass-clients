import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils.js";
import * as Crypto from "expo-crypto";
import { secureStorage } from "../storage/secure-storage";

/**
 * Device-local PIN verifier, for unlocking while offline only.
 *
 * The PIN itself is never stored: the secure store holds a random salt and
 * the PBKDF2-SHA256 hash of the PIN. The platform stays the authority
 * (`POST /auth/pin/verify`); payments and other step-ups never use this.
 */
const SALT_BYTE_COUNT = 16;
const DERIVED_KEY_BYTE_COUNT = 32;
/**
 * Kept modest because the hash runs in JavaScript on low-end phones. The
 * salt and hash sit in the Keychain / Keystore, which is the real barrier
 * for a four-digit secret.
 */
const PBKDF2_ITERATIONS = 10_000;

interface StoredPinVerifier {
  saltHex: string;
  hashHex: string;
  iterations: number;
}

function derivePinHash(
  pin: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  return pbkdf2Async(sha256, utf8ToBytes(pin), salt, {
    c: iterations,
    dkLen: DERIVED_KEY_BYTE_COUNT,
  });
}

function areBytesEqual(firstBytes: Uint8Array, secondBytes: Uint8Array) {
  if (firstBytes.length !== secondBytes.length) {
    return false;
  }
  let difference = 0;
  for (let position = 0; position < firstBytes.length; position += 1) {
    difference |= (firstBytes[position] ?? 0) ^ (secondBytes[position] ?? 0);
  }
  return difference === 0;
}

async function readStoredVerifier(): Promise<StoredPinVerifier | null> {
  const storedText = await secureStorage.read("pinVerifier");
  if (storedText === null) {
    return null;
  }
  try {
    const storedValue = JSON.parse(storedText) as Partial<StoredPinVerifier>;
    if (
      typeof storedValue.saltHex !== "string" ||
      typeof storedValue.hashHex !== "string" ||
      typeof storedValue.iterations !== "number"
    ) {
      return null;
    }
    return {
      saltHex: storedValue.saltHex,
      hashHex: storedValue.hashHex,
      iterations: storedValue.iterations,
    };
  } catch {
    return null;
  }
}

/** Stores the verifier for a PIN the platform has just accepted. */
export async function storeLocalPinVerifier(pin: string): Promise<void> {
  const salt = await Crypto.getRandomBytesAsync(SALT_BYTE_COUNT);
  const pinHash = await derivePinHash(pin, salt, PBKDF2_ITERATIONS);
  const verifier: StoredPinVerifier = {
    saltHex: bytesToHex(salt),
    hashHex: bytesToHex(pinHash),
    iterations: PBKDF2_ITERATIONS,
  };
  await secureStorage.write("pinVerifier", JSON.stringify(verifier));
}

export async function hasLocalPinVerifier(): Promise<boolean> {
  return (await readStoredVerifier()) !== null;
}

/**
 * Checks a PIN against the stored verifier. Resolves `null` when this phone
 * has no verifier (the PIN was never entered here while online).
 */
export async function verifyPinLocally(pin: string): Promise<boolean | null> {
  const verifier = await readStoredVerifier();
  if (verifier === null) {
    return null;
  }
  const pinHash = await derivePinHash(
    pin,
    hexToBytes(verifier.saltHex),
    verifier.iterations,
  );
  return areBytesEqual(pinHash, hexToBytes(verifier.hashHex));
}
