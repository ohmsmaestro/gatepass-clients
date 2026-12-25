/**
 * The pass token of platform SYSTEM_DESIGN 9.3, as the phone writes it for
 * a pass made without internet: `GP1.<P>.<S>`, where `P` is the base64url
 * (no padding) of a CBOR map with single-letter text keys and `S` the
 * base64url of the 64-byte Ed25519 signature over the ASCII bytes of
 * `GP1.<P>`.
 *
 * Keys are written in the order of the platform's table: `k i v e u l t f
 * x n r [g] h c`. `i` and `u` are the 16 raw bytes of the UUID; `v f x n`
 * are unsigned integers; everything else is text (`c` keeps its leading
 * zeros). `g` is left out when the pass names no person. A phone never
 * writes `s` (staff schedule) or `a` (gate tag): it signs guest and
 * delivery passes for any gate only.
 */
export interface OfflinePassClaims {
  /** `k`: the key id the platform gave this phone's pass key (`D-…`). */
  keyIdentifier: string;
  /** `i`: the pass id, a UUID made on the phone. */
  passId: string;
  /** `e`: the estate's 3-letter code. */
  estateCode: string;
  /** `u`: the unit's id. */
  unitId: string;
  /** `l`: the unit as the guard reads it, "House 12". */
  unitLabel: string;
  /** `t`: `G` guest, `D` delivery. */
  typeCode: "G" | "D";
  /** `f` and `x`: the window in epoch seconds. */
  validFromEpochSecond: number;
  validUntilEpochSecond: number;
  /** `n`: party size. */
  partySize: number;
  /** `g`: the guest's first name; `null` for a delivery without a rider's name. */
  guestFirstName: string | null;
  /** `h`: first name of the resident who made the pass. */
  hostName: string;
  /** `c`: the six-digit gate code. */
  gateCode: string;
}

export const PASS_TOKEN_PREFIX = "GP1";
/** A pass made on a phone is version 1 and single entry. */
const FIRST_TOKEN_VERSION = 1;
const SINGLE_ENTRY_CODE = "1";

const MAJOR_UNSIGNED = 0;
const MAJOR_BYTES = 2;
const MAJOR_TEXT = 3;
const MAJOR_MAP = 5;
const UUID_BYTE_COUNT = 16;
const BASE64_URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** A CBOR head: the major type with its length or value, in the shortest form (RFC 8949 section 3). */
function writeHead(bytes: number[], majorType: number, value: number): void {
  const typeBits = majorType << 5;
  if (value < 24) {
    bytes.push(typeBits | value);
  } else if (value < 0x100) {
    bytes.push(typeBits | 24, value);
  } else if (value < 0x10000) {
    bytes.push(typeBits | 25, value >>> 8, value & 0xff);
  } else if (value < 0x100000000) {
    bytes.push(
      typeBits | 26,
      (value >>> 24) & 0xff,
      (value >>> 16) & 0xff,
      (value >>> 8) & 0xff,
      value & 0xff,
    );
  } else {
    // Epoch seconds pass 32 bits in 2106; the high half is written apart
    // because bit operators work on 32 bits.
    const highHalf = Math.floor(value / 0x100000000);
    const lowHalf = value % 0x100000000;
    bytes.push(
      typeBits | 27,
      (highHalf >>> 24) & 0xff,
      (highHalf >>> 16) & 0xff,
      (highHalf >>> 8) & 0xff,
      highHalf & 0xff,
      (lowHalf >>> 24) & 0xff,
      (lowHalf >>> 16) & 0xff,
      (lowHalf >>> 8) & 0xff,
      lowHalf & 0xff,
    );
  }
}

/** UTF-8 bytes of a text; Hermes has no `TextEncoder` on every version. */
export function utf8Bytes(text: string): number[] {
  const bytes: number[] = [];
  for (const character of text) {
    const codePoint = character.codePointAt(0) ?? 0;
    if (codePoint < 0x80) {
      bytes.push(codePoint);
    } else if (codePoint < 0x800) {
      bytes.push(0xc0 | (codePoint >> 6), 0x80 | (codePoint & 0x3f));
    } else if (codePoint < 0x10000) {
      bytes.push(
        0xe0 | (codePoint >> 12),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    } else {
      bytes.push(
        0xf0 | (codePoint >> 18),
        0x80 | ((codePoint >> 12) & 0x3f),
        0x80 | ((codePoint >> 6) & 0x3f),
        0x80 | (codePoint & 0x3f),
      );
    }
  }
  return bytes;
}

function writeText(bytes: number[], text: string): void {
  const textBytes = utf8Bytes(text);
  writeHead(bytes, MAJOR_TEXT, textBytes.length);
  for (const textByte of textBytes) {
    bytes.push(textByte);
  }
}

function writeUnsigned(bytes: number[], value: number): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error("A pass token number must be a whole number of zero or more.");
  }
  writeHead(bytes, MAJOR_UNSIGNED, value);
}

/** The 16 raw bytes of a UUID in its usual text form. */
function uuidBytes(uuid: string): number[] {
  const hexadecimal = uuid.replaceAll("-", "");
  if (!/^[0-9a-fA-F]{32}$/.test(hexadecimal)) {
    throw new Error("A pass token id must be a UUID.");
  }
  const bytes: number[] = [];
  for (let position = 0; position < UUID_BYTE_COUNT; position += 1) {
    bytes.push(Number.parseInt(hexadecimal.slice(position * 2, position * 2 + 2), 16));
  }
  return bytes;
}

function writeUuid(bytes: number[], uuid: string): void {
  writeHead(bytes, MAJOR_BYTES, UUID_BYTE_COUNT);
  for (const uuidByte of uuidBytes(uuid)) {
    bytes.push(uuidByte);
  }
}

/** The CBOR payload of a pass the phone signs. */
export function encodePassTokenPayload(claims: OfflinePassClaims): Uint8Array {
  const bytes: number[] = [];
  const entryCount = claims.guestFirstName === null ? 13 : 14;
  writeHead(bytes, MAJOR_MAP, entryCount);
  writeText(bytes, "k");
  writeText(bytes, claims.keyIdentifier);
  writeText(bytes, "i");
  writeUuid(bytes, claims.passId);
  writeText(bytes, "v");
  writeUnsigned(bytes, FIRST_TOKEN_VERSION);
  writeText(bytes, "e");
  writeText(bytes, claims.estateCode);
  writeText(bytes, "u");
  writeUuid(bytes, claims.unitId);
  writeText(bytes, "l");
  writeText(bytes, claims.unitLabel);
  writeText(bytes, "t");
  writeText(bytes, claims.typeCode);
  writeText(bytes, "f");
  writeUnsigned(bytes, claims.validFromEpochSecond);
  writeText(bytes, "x");
  writeUnsigned(bytes, claims.validUntilEpochSecond);
  writeText(bytes, "n");
  writeUnsigned(bytes, claims.partySize);
  writeText(bytes, "r");
  writeText(bytes, SINGLE_ENTRY_CODE);
  if (claims.guestFirstName !== null) {
    writeText(bytes, "g");
    writeText(bytes, claims.guestFirstName);
  }
  writeText(bytes, "h");
  writeText(bytes, claims.hostName);
  writeText(bytes, "c");
  writeText(bytes, claims.gateCode);
  return Uint8Array.from(bytes);
}

/** Base64url without padding (RFC 4648 section 5). */
export function bytesToBase64Url(bytes: Uint8Array): string {
  let encoded = "";
  for (let position = 0; position < bytes.length; position += 3) {
    const firstByte = bytes[position] ?? 0;
    const secondByte = bytes[position + 1];
    const thirdByte = bytes[position + 2];
    const triple =
      (firstByte << 16) | ((secondByte ?? 0) << 8) | (thirdByte ?? 0);
    encoded += BASE64_URL_ALPHABET[(triple >> 18) & 63];
    encoded += BASE64_URL_ALPHABET[(triple >> 12) & 63];
    if (secondByte !== undefined) {
      encoded += BASE64_URL_ALPHABET[(triple >> 6) & 63];
    }
    if (thirdByte !== undefined) {
      encoded += BASE64_URL_ALPHABET[triple & 63];
    }
  }
  return encoded;
}

/** The text a key signs: `GP1.<payload>`. */
export function passTokenSignedText(claims: OfflinePassClaims): string {
  return `${PASS_TOKEN_PREFIX}.${bytesToBase64Url(encodePassTokenPayload(claims))}`;
}

/**
 * The whole token. `sign` gets the ASCII bytes of `GP1.<payload>` and
 * answers the 64-byte Ed25519 signature (the device pass key).
 */
export async function buildPassToken(
  claims: OfflinePassClaims,
  sign: (message: Uint8Array) => Promise<Uint8Array>,
): Promise<string> {
  const signedText = passTokenSignedText(claims);
  const signature = await sign(Uint8Array.from(utf8Bytes(signedText)));
  return `${signedText}.${bytesToBase64Url(signature)}`;
}
