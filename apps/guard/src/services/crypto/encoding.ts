/** Byte and text encodings used by the device keys and the PIN verifier. */

const HEXADECIMAL_DIGITS = "0123456789abcdef";
const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const BASE64_URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

export function bytesToHex(bytes: Uint8Array): string {
  let hexText = "";
  for (const byte of bytes) {
    hexText += HEXADECIMAL_DIGITS[byte >> 4];
    hexText += HEXADECIMAL_DIGITS[byte & 0x0f];
  }
  return hexText;
}

/**
 * Decodes base64 in either alphabet, with or without padding. Returns `null`
 * when the text holds a character outside both alphabets.
 */
export function base64ToBytes(encodedText: string): Uint8Array | null {
  const unpaddedText = encodedText.replace(/=+$/, "");
  const decodedBytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;
  for (const character of unpaddedText) {
    const standardValue = BASE64_ALPHABET.indexOf(character);
    const characterValue =
      standardValue >= 0
        ? standardValue
        : BASE64_URL_ALPHABET.indexOf(character);
    if (characterValue < 0) {
      return null;
    }
    bitBuffer = (bitBuffer << 6) | characterValue;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      decodedBytes.push((bitBuffer >> bitCount) & 0xff);
    }
  }
  return Uint8Array.from(decodedBytes);
}

/** base64url without padding: the contract's form for keys and signatures. */
export function bytesToBase64Url(bytes: Uint8Array): string {
  let encodedText = "";
  for (let position = 0; position < bytes.length; position += 3) {
    const firstByte = bytes[position] ?? 0;
    const secondByte = bytes[position + 1];
    const thirdByte = bytes[position + 2];
    encodedText += BASE64_URL_ALPHABET[firstByte >> 2];
    encodedText +=
      BASE64_URL_ALPHABET[((firstByte & 0x03) << 4) | ((secondByte ?? 0) >> 4)];
    if (secondByte !== undefined) {
      encodedText +=
        BASE64_URL_ALPHABET[
          ((secondByte & 0x0f) << 2) | ((thirdByte ?? 0) >> 6)
        ];
    }
    if (thirdByte !== undefined) {
      encodedText += BASE64_URL_ALPHABET[thirdByte & 0x3f];
    }
  }
  return encodedText;
}

/** Compares two texts without stopping at the first difference. */
export function areTextsEqualInConstantTime(
  firstText: string,
  secondText: string,
): boolean {
  if (firstText.length !== secondText.length) {
    return false;
  }
  let difference = 0;
  for (let position = 0; position < firstText.length; position += 1) {
    difference |=
      firstText.charCodeAt(position) ^ secondText.charCodeAt(position);
  }
  return difference === 0;
}
