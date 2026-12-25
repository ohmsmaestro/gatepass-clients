/**
 * The platform's offline PIN verifier: an Argon2id encoded hash with a
 * per-device salt (SYSTEM_DESIGN section 5). The phone never stores a PIN.
 *
 * `$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`, salt and hash in base64
 * without padding.
 */
export interface Argon2idParameters {
  memoryKibibytes: number;
  iterations: number;
  parallelism: number;
  /** Base64 text of the salt, as written in the encoded string. */
  saltBase64: string;
  /** Base64 text of the expected hash. */
  hashBase64: string;
}

const ENCODED_VERIFIER_PATTERN =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/_-]+)\$([A-Za-z0-9+/_-]+)$/;

/** `null` when the text is not an Argon2id version 19 encoded hash. */
export function parseArgon2idVerifier(
  encodedVerifier: string,
): Argon2idParameters | null {
  const matchedParts = ENCODED_VERIFIER_PATTERN.exec(encodedVerifier.trim());
  if (matchedParts === null) {
    return null;
  }
  const [, memoryText, iterationsText, parallelismText, saltText, hashText] =
    matchedParts;
  if (saltText === undefined || hashText === undefined) {
    return null;
  }
  return {
    memoryKibibytes: Number(memoryText),
    iterations: Number(iterationsText),
    parallelism: Number(parallelismText),
    saltBase64: saltText,
    hashBase64: hashText,
  };
}
