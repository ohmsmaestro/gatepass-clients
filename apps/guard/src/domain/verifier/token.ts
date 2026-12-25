import { type CborMap, decodeCbor, isCborMap } from "./cbor";

/**
 * The pass token of platform SYSTEM_DESIGN 9.3: `GP1.<P>.<S>`. `P` is the
 * base64url (no padding) of a CBOR map with single-letter text keys; `S` is
 * the base64url of the 64-byte Ed25519 signature over the ASCII bytes of
 * `GP1.<P>`.
 *
 * Value types, as the platform codec (`PassTokenCodec`) and the tenant app
 * (`passToken.ts`) write them: `k e l t r g h c a` text; `i u` the 16 raw
 * bytes of a UUID; `v f x n` unsigned integers; `s` an array of three
 * unsigned integers. `g`, `s` and `a` are optional. Unknown keys are
 * ignored. Nothing here checks who signed the token.
 */
export type PassTypeCode = "G" | "D" | "S" | "E";
export type EntryRuleCode = "1" | "M";

export interface StaffScheduleClaim {
  /** Seven bits: bit 0 = Sunday, bit 1 = Monday … bit 6 = Saturday. */
  dayMask: number;
  /** Minutes of the estate's day. */
  arriveFromMinutes: number;
  leaveByMinutes: number;
}

export interface PassTokenClaims {
  /** `k`: estate key (`PLM-202612-1`) or resident device key (`D-7f3a9c`). */
  keyId: string;
  /** `i` */
  passId: string;
  /** `v` */
  version: number;
  /** `e` */
  estateCode: string;
  /** `u` and `l` */
  unitId: string;
  unitLabel: string;
  /** `t` */
  typeCode: PassTypeCode;
  /** `f` and `x`, Unix seconds. */
  validFromSeconds: number;
  validUntilSeconds: number;
  /** `n`: party size, or the guest limit of an event. */
  partySize: number;
  /** `r` */
  entryRule: EntryRuleCode;
  /** `g`: left out for open-code events and passes that name no person. */
  guestFirstName: string | null;
  /** `h` */
  hostName: string;
  /** `c`: six digits, leading zeros kept. */
  gateCode: string;
  /** `s`: staff passes only. */
  staffSchedule: StaffScheduleClaim | null;
  /** `a`: the gate the pass is restricted to; `null` = any gate. */
  gateTag: string | null;
}

export interface ParsedPassToken {
  claims: PassTokenClaims;
  /** `GP1.<P>`: the text the key signed, as ASCII. */
  signedText: string;
  /** 64 bytes. */
  signature: Uint8Array;
}

export type PassTokenParseResult =
  | { isToken: true; token: ParsedPassToken }
  /** Not a Gatepass code at all: nothing is logged (decision table row 1). */
  | { isToken: false; problem: "NOT_GATEPASS" }
  /** Starts with `GP1.` but cannot be read (row 2). */
  | { isToken: false; problem: "MALFORMED" };

export const PASS_TOKEN_PREFIX = "GP1";
const SIGNATURE_BYTE_COUNT = 64;
const UUID_BYTE_COUNT = 16;
const MAXIMUM_TOKEN_CHARACTERS = 1024;
const BASE64_URL_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const GATE_CODE_PATTERN = /^\d{6}$/;
const MINUTES_PER_DAY = 1440;
const DAY_MASK_LIMIT = 0x7f;

/** Strict base64url without padding; `null` on any other character. */
export function decodeBase64Url(encodedText: string): Uint8Array | null {
  if (encodedText.length % 4 === 1) {
    return null;
  }
  const decodedBytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;
  for (const character of encodedText) {
    const characterValue = BASE64_URL_ALPHABET.indexOf(character);
    if (characterValue < 0) {
      return null;
    }
    bitBuffer = ((bitBuffer << 6) | characterValue) & 0xffffff;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      decodedBytes.push((bitBuffer >> bitCount) & 0xff);
    }
  }
  return Uint8Array.from(decodedBytes);
}

/** The ASCII bytes of the signed text; `null` if it holds anything else. */
export function asciiBytes(text: string): Uint8Array | null {
  const bytes = new Uint8Array(text.length);
  for (let position = 0; position < text.length; position += 1) {
    const characterCode = text.charCodeAt(position);
    if (characterCode > 0x7f) {
      return null;
    }
    bytes[position] = characterCode;
  }
  return bytes;
}

function uuidText(bytes: Uint8Array): string {
  let hexText = "";
  for (const byte of bytes) {
    hexText += byte.toString(16).padStart(2, "0");
  }
  return [
    hexText.slice(0, 8),
    hexText.slice(8, 12),
    hexText.slice(12, 16),
    hexText.slice(16, 20),
    hexText.slice(20),
  ].join("-");
}

const MALFORMED: PassTokenParseResult = {
  isToken: false,
  problem: "MALFORMED",
};

/**
 * Takes a scanned text apart. Never throws: text that is not a pass token
 * and tokens that cannot be read come back as typed problems.
 */
export function parsePassToken(scannedText: string): PassTokenParseResult {
  const tokenText = scannedText.trim();
  if (!tokenText.startsWith(`${PASS_TOKEN_PREFIX}.`)) {
    return { isToken: false, problem: "NOT_GATEPASS" };
  }
  if (tokenText.length > MAXIMUM_TOKEN_CHARACTERS) {
    return MALFORMED;
  }
  const parts = tokenText.split(".");
  if (parts.length !== 3) {
    return MALFORMED;
  }
  const payloadText = parts[1] ?? "";
  const payload = decodeBase64Url(payloadText);
  const signature = decodeBase64Url(parts[2] ?? "");
  if (
    payload === null ||
    signature === null ||
    signature.length !== SIGNATURE_BYTE_COUNT
  ) {
    return MALFORMED;
  }
  const decodedPayload = decodeCbor(payload);
  if (!isCborMap(decodedPayload)) {
    return MALFORMED;
  }
  const entries: CborMap = decodedPayload;

  function text(key: string): string | null {
    const value = entries[key];
    return typeof value === "string" ? value : null;
  }
  function wholeNumber(key: string): number | null {
    const value = entries[key];
    return typeof value === "number" ? value : null;
  }
  function uuid(key: string): string | null {
    const value = entries[key];
    return value instanceof Uint8Array && value.length === UUID_BYTE_COUNT
      ? uuidText(value)
      : null;
  }

  const keyId = text("k");
  const passId = uuid("i");
  const version = wholeNumber("v");
  const estateCode = text("e");
  const unitId = uuid("u");
  const unitLabel = text("l");
  const typeCode = text("t");
  const validFromSeconds = wholeNumber("f");
  const validUntilSeconds = wholeNumber("x");
  const partySize = wholeNumber("n");
  const entryRule = text("r");
  const hostName = text("h");
  const gateCode = text("c");
  if (
    keyId === null ||
    passId === null ||
    version === null ||
    estateCode === null ||
    unitId === null ||
    unitLabel === null ||
    validFromSeconds === null ||
    validUntilSeconds === null ||
    partySize === null ||
    hostName === null ||
    gateCode === null ||
    !GATE_CODE_PATTERN.test(gateCode) ||
    (typeCode !== "G" &&
      typeCode !== "D" &&
      typeCode !== "S" &&
      typeCode !== "E") ||
    (entryRule !== "1" && entryRule !== "M")
  ) {
    return MALFORMED;
  }

  // Optional claims: present with the wrong type is malformed, not absent.
  const guestValue = entries.g;
  if (guestValue !== undefined && typeof guestValue !== "string") {
    return MALFORMED;
  }
  const gateTagValue = entries.a;
  if (gateTagValue !== undefined && typeof gateTagValue !== "string") {
    return MALFORMED;
  }
  let staffSchedule: StaffScheduleClaim | null = null;
  const scheduleValue = entries.s;
  if (scheduleValue !== undefined) {
    if (!Array.isArray(scheduleValue) || scheduleValue.length !== 3) {
      return MALFORMED;
    }
    const [dayMask, arriveFromMinutes, leaveByMinutes] = scheduleValue;
    if (
      typeof dayMask !== "number" ||
      typeof arriveFromMinutes !== "number" ||
      typeof leaveByMinutes !== "number" ||
      dayMask > DAY_MASK_LIMIT ||
      arriveFromMinutes > MINUTES_PER_DAY ||
      leaveByMinutes > MINUTES_PER_DAY
    ) {
      return MALFORMED;
    }
    staffSchedule = { dayMask, arriveFromMinutes, leaveByMinutes };
  }

  return {
    isToken: true,
    token: {
      claims: {
        keyId,
        passId,
        version,
        estateCode,
        unitId,
        unitLabel,
        typeCode,
        validFromSeconds,
        validUntilSeconds,
        partySize,
        entryRule,
        guestFirstName: guestValue ? guestValue : null,
        hostName,
        gateCode,
        staffSchedule,
        gateTag: gateTagValue ? gateTagValue : null,
      },
      signedText: `${PASS_TOKEN_PREFIX}.${payloadText}`,
      signature,
    },
  };
}
