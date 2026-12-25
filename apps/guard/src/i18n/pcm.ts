import type { copy } from "./en";

/**
 * Nigerian Pidgin (`pcm`): the second locale of the guard app (PRD
 * GRD-NFR-013, ADR-14, OQ-30). It ships in the bundle but nothing selects
 * it: the app always starts in English until a language control is
 * designed, and adding that control is then a UI ticket only.
 *
 * The seven strings are the ones the design carries for 74 · Scan or enter
 * code (design notes, screen 74); nothing here was translated for this
 * build. They are keyed like `copy` in `en.ts`, which stays the source of
 * every key, so a renamed key fails type-check here too. "Check am" is the
 * design's word for the button that verifies a typed code.
 *
 * A string that is missing here falls back to English.
 */
type CopyOverrides<Resource> = {
  [Key in keyof Resource]?: Resource[Key] extends (
    ...parameters: infer Parameters
  ) => string
    ? (...parameters: Parameters) => string
    : Resource[Key] extends string
      ? string
      : CopyOverrides<Resource[Key]>;
};

export const pidginCopy: CopyOverrides<typeof copy> = {
  scan: {
    scanQr: "Scan QR",
    enterCode: "Type code",
    pointAtQr: "Point am for di QR",
    noPass: "No get pass",
    onSite: "Dey inside",
    verifyCode: "Check am",
    /** "No network · 312 pass dey phone" */
    worksOffline: (passCount: number) =>
      `No network · ${passCount} pass dey phone`,
  },
};
