/** Shift PINs are four digits (contract schema `GuardPin`). */
export const GUARD_PIN_LENGTH = 4;

const ASCENDING_RUN = "0123456789";

/**
 * The local pre-check before the platform's `PIN_WEAK` rule (GRD-129):
 * 0000-style repeats and the 1234 run. Birth years are judged by the
 * platform, which knows more than the phone does.
 */
export function isWeakGuardPin(pin: string): boolean {
  if (pin.length !== GUARD_PIN_LENGTH) {
    return false;
  }
  const hasOneRepeatedDigit = new Set(pin).size === 1;
  return hasOneRepeatedDigit || ASCENDING_RUN.includes(pin);
}
