import type { Ed25519Verifier } from "../../domain/verifier/verifier";

/**
 * Ed25519 and random bytes from native libsodium through JSI
 * (guard ARCHITECTURE section 10, ADR-03).
 *
 * The library is loaded on first use, so a build without the native module
 * (design preview in a plain bundle) still starts; the call then rejects.
 */

export interface DeviceKeyPair {
  /** 32 bytes; sent to the platform at enrolment. */
  publicKey: Uint8Array;
  /** libsodium secret key (64 bytes); never leaves the secure store. */
  privateKey: Uint8Array;
}

export interface DeviceCrypto extends Ed25519Verifier {
  generateKeyPair(): DeviceKeyPair;
  /** Detached signature over the UTF-8 bytes of `message`. */
  sign(message: string, privateKey: Uint8Array): Uint8Array;
  randomBytes(byteCount: number): Uint8Array;
  /**
   * A 128-bit BLAKE2b hash of `text` in hexadecimal: how telemetry names a
   * guard without carrying the guard's id (PRD section 9).
   */
  fingerprint(text: string): string;
}

const FINGERPRINT_BYTES = 16;

let deviceCryptoInProgress: Promise<DeviceCrypto> | null = null;

export function loadDeviceCrypto(): Promise<DeviceCrypto> {
  deviceCryptoInProgress ??= (async () => {
    const sodium = await import("react-native-libsodium");
    await sodium.ready;
    const deviceCrypto: DeviceCrypto = {
      generateKeyPair() {
        const keyPair = sodium.crypto_sign_keypair();
        return {
          publicKey: keyPair.publicKey,
          privateKey: keyPair.privateKey,
        };
      },
      sign: (message, privateKey) =>
        sodium.crypto_sign_detached(message, privateKey),
      verify: (signature, message, publicKey) =>
        sodium.crypto_sign_verify_detached(signature, message, publicKey),
      randomBytes: (byteCount) => sodium.randombytes_buf(byteCount),
      fingerprint: (text) =>
        sodium.crypto_generichash(FINGERPRINT_BYTES, text, null, "hex"),
    };
    return deviceCrypto;
  })();
  // A failed load is retried on the next call.
  deviceCryptoInProgress.catch(() => {
    deviceCryptoInProgress = null;
  });
  return deviceCryptoInProgress;
}

/**
 * UUIDv7 (time-ordered): gate event ids and idempotency keys
 * (SYSTEM_DESIGN section 6.3).
 */
export function createUuidVersion7(
  randomBytes: Uint8Array,
  nowMilliseconds: number,
): string {
  const uuidBytes = new Uint8Array(16);
  uuidBytes.set(randomBytes.subarray(0, 16));
  let remainingTime = nowMilliseconds;
  for (let position = 5; position >= 0; position -= 1) {
    uuidBytes[position] = remainingTime % 256;
    remainingTime = Math.floor(remainingTime / 256);
  }
  uuidBytes[6] = ((uuidBytes[6] ?? 0) & 0x0f) | 0x70;
  uuidBytes[8] = ((uuidBytes[8] ?? 0) & 0x3f) | 0x80;
  const hexText = Array.from(uuidBytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return [
    hexText.slice(0, 8),
    hexText.slice(8, 12),
    hexText.slice(12, 16),
    hexText.slice(16, 20),
    hexText.slice(20),
  ].join("-");
}
