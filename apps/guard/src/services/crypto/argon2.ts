import { parseArgon2idVerifier } from "../../domain/pin/argon2Verifier";
import {
  areTextsEqualInConstantTime,
  base64ToBytes,
  bytesToHex,
} from "./encoding";

/**
 * Native Argon2id (guard ARCHITECTURE section 10): hashes the typed PIN with
 * the parameters and salt encoded in the platform's verifier and compares in
 * constant time.
 *
 * Resolves `null` when the PIN cannot be checked on this phone: the verifier
 * is not an Argon2id string, or the native module is not in this build.
 */
export async function verifyPinAgainstVerifier(
  pin: string,
  encodedVerifier: string,
): Promise<boolean | null> {
  const parameters = parseArgon2idVerifier(encodedVerifier);
  if (parameters === null) {
    return null;
  }
  const saltBytes = base64ToBytes(parameters.saltBase64);
  const expectedHashBytes = base64ToBytes(parameters.hashBase64);
  if (saltBytes === null || expectedHashBytes === null) {
    return null;
  }
  try {
    // Loaded on first use: the module reads its native half when imported.
    const { default: hashWithArgon2 } = await import("react-native-argon2");
    const hashResult = await hashWithArgon2(pin, bytesToHex(saltBytes), {
      mode: "argon2id",
      memory: parameters.memoryKibibytes,
      iterations: parameters.iterations,
      parallelism: parameters.parallelism,
      hashLength: expectedHashBytes.length,
      saltEncoding: "hex",
    });
    return areTextsEqualInConstantTime(
      hashResult.rawHash.toLowerCase(),
      bytesToHex(expectedHashBytes),
    );
  } catch {
    return null;
  }
}
