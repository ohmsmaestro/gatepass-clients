/**
 * The small part of CBOR (RFC 8949) a pass token uses: unsigned integers,
 * byte strings, text strings, arrays and maps with text keys, all with
 * definite lengths. Anything else is refused, so a token the platform or a
 * resident's phone did not write never decodes.
 */
export type CborValue =
  number | string | Uint8Array | CborValue[] | CborMap;

export interface CborMap {
  [key: string]: CborValue;
}

const MAJOR_UNSIGNED = 0;
const MAJOR_BYTES = 2;
const MAJOR_TEXT = 3;
const MAJOR_ARRAY = 4;
const MAJOR_MAP = 5;
/** A token is a few hundred bytes; deeper nesting is not a pass token. */
const MAXIMUM_DEPTH = 4;
const MAXIMUM_ITEMS = 64;

class CborFormatError extends Error {}

/** Decodes UTF-8 without `TextDecoder`, which Hermes lacks on some versions. */
function decodeUtf8(bytes: Uint8Array): string {
  let text = "";
  let position = 0;
  while (position < bytes.length) {
    const firstByte = bytes[position] ?? 0;
    let codePoint: number;
    let continuationCount: number;
    if (firstByte < 0x80) {
      codePoint = firstByte;
      continuationCount = 0;
    } else if (firstByte >= 0xc2 && firstByte < 0xe0) {
      codePoint = firstByte & 0x1f;
      continuationCount = 1;
    } else if (firstByte >= 0xe0 && firstByte < 0xf0) {
      codePoint = firstByte & 0x0f;
      continuationCount = 2;
    } else if (firstByte >= 0xf0 && firstByte < 0xf5) {
      codePoint = firstByte & 0x07;
      continuationCount = 3;
    } else {
      throw new CborFormatError("Text is not UTF-8.");
    }
    if (position + continuationCount > bytes.length - 1) {
      throw new CborFormatError("Text is cut short.");
    }
    for (let offset = 1; offset <= continuationCount; offset += 1) {
      const continuationByte = bytes[position + offset] ?? 0;
      if ((continuationByte & 0xc0) !== 0x80) {
        throw new CborFormatError("Text is not UTF-8.");
      }
      codePoint = (codePoint << 6) | (continuationByte & 0x3f);
    }
    text += String.fromCodePoint(codePoint);
    position += continuationCount + 1;
  }
  return text;
}

/**
 * Decodes one CBOR item that must fill `bytes` exactly. Returns `null` for
 * anything malformed, truncated, too deep or of a type a token never holds.
 */
export function decodeCbor(bytes: Uint8Array): CborValue | null {
  let position = 0;

  function readByte(): number {
    const byte = bytes[position];
    if (byte === undefined) {
      throw new CborFormatError("Item is cut short.");
    }
    position += 1;
    return byte;
  }

  function readHead(): { majorType: number; value: number } {
    const firstByte = readByte();
    const majorType = firstByte >> 5;
    const additionalInformation = firstByte & 0x1f;
    if (additionalInformation < 24) {
      return { majorType, value: additionalInformation };
    }
    const byteCount =
      additionalInformation === 24
        ? 1
        : additionalInformation === 25
          ? 2
          : additionalInformation === 26
            ? 4
            : additionalInformation === 27
              ? 8
              : 0;
    if (byteCount === 0) {
      throw new CborFormatError("Indefinite lengths are not used.");
    }
    let value = 0;
    for (let count = 0; count < byteCount; count += 1) {
      // Multiplication, not a shift: epoch seconds can pass 32 bits.
      value = value * 256 + readByte();
    }
    if (!Number.isSafeInteger(value)) {
      throw new CborFormatError("Number is too large.");
    }
    return { majorType, value };
  }

  function readSlice(length: number): Uint8Array {
    if (position + length > bytes.length) {
      throw new CborFormatError("Item is cut short.");
    }
    const slice = bytes.slice(position, position + length);
    position += length;
    return slice;
  }

  function readItem(depth: number): CborValue {
    if (depth > MAXIMUM_DEPTH) {
      throw new CborFormatError("Nested too deep.");
    }
    const { majorType, value } = readHead();
    switch (majorType) {
      case MAJOR_UNSIGNED:
        return value;
      case MAJOR_BYTES:
        return readSlice(value);
      case MAJOR_TEXT:
        return decodeUtf8(readSlice(value));
      case MAJOR_ARRAY: {
        if (value > MAXIMUM_ITEMS) {
          throw new CborFormatError("Too many items.");
        }
        const items: CborValue[] = [];
        for (let count = 0; count < value; count += 1) {
          items.push(readItem(depth + 1));
        }
        return items;
      }
      case MAJOR_MAP: {
        if (value > MAXIMUM_ITEMS) {
          throw new CborFormatError("Too many entries.");
        }
        const entries: CborMap = Object.create(null) as CborMap;
        for (let count = 0; count < value; count += 1) {
          const key = readItem(depth + 1);
          if (typeof key !== "string") {
            throw new CborFormatError("Map keys are text.");
          }
          if (key in entries) {
            throw new CborFormatError("A key appears twice.");
          }
          entries[key] = readItem(depth + 1);
        }
        return entries;
      }
      default:
        throw new CborFormatError("Type is not used by pass tokens.");
    }
  }

  try {
    const item = readItem(0);
    if (position !== bytes.length) {
      return null;
    }
    return item;
  } catch (thrownValue) {
    if (thrownValue instanceof CborFormatError) {
      return null;
    }
    throw thrownValue;
  }
}

export function isCborMap(value: CborValue | null): value is CborMap {
  return (
    value !== null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    !(value instanceof Uint8Array)
  );
}
