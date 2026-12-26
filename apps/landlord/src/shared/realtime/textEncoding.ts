/**
 * UTF-8 `TextEncoder` and `TextDecoder` for a JavaScript engine that lacks
 * one of them. The STOMP client frames its messages with both; Hermes has
 * shipped `TextEncoder` for a while and `TextDecoder` only recently, so
 * each is added only when missing.
 */
class Utf8Encoder {
  readonly encoding = "utf-8";

  encode(text = ""): Uint8Array {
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
    return Uint8Array.from(bytes);
  }
}

const REPLACEMENT_CODE_POINT = 0xfffd;

class Utf8Decoder {
  readonly encoding = "utf-8";

  decode(input?: ArrayBuffer | ArrayBufferView): string {
    if (input === undefined) {
      return "";
    }
    const bytes = ArrayBuffer.isView(input)
      ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
      : new Uint8Array(input);
    let text = "";
    let position = 0;
    while (position < bytes.length) {
      const leadByte = bytes[position] ?? 0;
      const continuationCount =
        leadByte < 0x80 ? 0 : leadByte < 0xe0 ? 1 : leadByte < 0xf0 ? 2 : 3;
      let codePoint =
        continuationCount === 0
          ? leadByte
          : leadByte & (0x3f >> continuationCount);
      for (let offset = 1; offset <= continuationCount; offset += 1) {
        codePoint = (codePoint << 6) | ((bytes[position + offset] ?? 0) & 0x3f);
      }
      position += continuationCount + 1;
      text += String.fromCodePoint(
        codePoint <= 0x10ffff ? codePoint : REPLACEMENT_CODE_POINT,
      );
    }
    return text;
  }
}

/** Adds the missing class to the global object. Safe to call more than once. */
export function ensureTextEncoding(): void {
  const globalObject = globalThis as Record<string, unknown>;
  if (typeof globalObject.TextEncoder !== "function") {
    globalObject.TextEncoder = Utf8Encoder;
  }
  if (typeof globalObject.TextDecoder !== "function") {
    globalObject.TextDecoder = Utf8Decoder;
  }
}
