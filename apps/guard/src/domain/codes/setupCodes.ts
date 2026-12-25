/**
 * The three typed codes of setup and sign-in (contract `/guard/**`):
 * gate enrolment `PLM-G1-7QK`, guard setup `CHK-4821`, PIN reset `RST-9034`.
 */
const ENROLMENT_CODE_CHARACTER_COUNT = 8;
const ENROLMENT_CODE_PATTERN = /^[A-Z0-9]{3}-[A-Z0-9]{2}-[A-Z0-9]{3}$/;
const PREFIXED_CODE_DIGIT_COUNT = 4;

export type GuardCodePrefix = "CHK" | "RST";

function lettersAndDigitsOf(enteredText: string): string {
  return enteredText.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** `plmg17qk`, `PLM G1 7QK` → `PLM-G1-7QK` (estate, gate tag, three characters). */
export function formatEnrolmentCode(enteredText: string): string {
  const characters = lettersAndDigitsOf(enteredText).slice(
    0,
    ENROLMENT_CODE_CHARACTER_COUNT,
  );
  return [characters.slice(0, 3), characters.slice(3, 5), characters.slice(5)]
    .filter((characterGroup) => characterGroup.length > 0)
    .join("-");
}

export function isEnrolmentCodeComplete(code: string): boolean {
  return ENROLMENT_CODE_PATTERN.test(code);
}

/**
 * `chk4821` or just `4821` → `CHK-4821`. While only letters have been typed
 * they are shown as typed, so the field never fights the guard.
 */
export function formatPrefixedCode(
  prefix: GuardCodePrefix,
  enteredText: string,
): string {
  const digits = enteredText
    .replace(/\D/g, "")
    .slice(0, PREFIXED_CODE_DIGIT_COUNT);
  if (digits.length === 0) {
    return lettersAndDigitsOf(enteredText).slice(0, prefix.length);
  }
  return `${prefix}-${digits}`;
}

export function isPrefixedCodeComplete(
  prefix: GuardCodePrefix,
  code: string,
): boolean {
  return new RegExp(`^${prefix}-\\d{${PREFIXED_CODE_DIGIT_COUNT}}$`).test(code);
}
