const NIGERIA_COUNTRY_CODE = "234";
const NATIONAL_NUMBER_LENGTH = 10;
/** Nigerian mobile national numbers start with 7, 8 or 9 (070…, 080…, 090…). */
const NATIONAL_MOBILE_PATTERN = /^[789][01]\d{8}$/;
const MASK_CHARACTER = "•";

/**
 * Normalises any way a Nigerian mobile number is typed to E.164:
 * `0803 412 7781`, `803 412 7781`, `2348034127781`, `+234 803 412 7781`
 * → `+2348034127781`. Returns `null` when it is not a Nigerian mobile number.
 */
export function normalizeNigerianPhone(enteredPhone: string): string | null {
  const digitsOnly = enteredPhone.replace(/\D/g, "");
  let nationalNumber = digitsOnly;
  if (nationalNumber.startsWith(NIGERIA_COUNTRY_CODE)) {
    nationalNumber = nationalNumber.slice(NIGERIA_COUNTRY_CODE.length);
  }
  if (
    nationalNumber.startsWith("0") &&
    nationalNumber.length === NATIONAL_NUMBER_LENGTH + 1
  ) {
    nationalNumber = nationalNumber.slice(1);
  }
  if (!NATIONAL_MOBILE_PATTERN.test(nationalNumber)) {
    return null;
  }
  return `+${NIGERIA_COUNTRY_CODE}${nationalNumber}`;
}

export function isNigerianPhone(enteredPhone: string): boolean {
  return normalizeNigerianPhone(enteredPhone) !== null;
}

/** Display form: `+2348034127781` → `+234 803 412 7781`. */
export function formatPhone(phone: string): string {
  const normalizedPhone = normalizeNigerianPhone(phone);
  if (normalizedPhone === null) {
    return phone;
  }
  const nationalNumber = normalizedPhone.slice(NIGERIA_COUNTRY_CODE.length + 1);
  return `+${NIGERIA_COUNTRY_CODE} ${nationalNumber.slice(0, 3)} ${nationalNumber.slice(3, 6)} ${nationalNumber.slice(6)}`;
}

/**
 * Groups a national number 3-3-4 while it is typed under a fixed +234
 * prefix, dropping a leading zero: `08034127781` → `803 412 7781`.
 */
export function formatNationalPhoneInput(enteredPhone: string): string {
  const digitsOnly = enteredPhone
    .replace(/\D/g, "")
    .replace(/^0/, "")
    .slice(0, NATIONAL_NUMBER_LENGTH);
  return [digitsOnly.slice(0, 3), digitsOnly.slice(3, 6), digitsOnly.slice(6)]
    .filter((digitGroup) => digitGroup.length > 0)
    .join(" ");
}

/**
 * Masked display form: `+2348034127781` → `+234 803 ••• 7781`.
 * The server sends already-masked values where privacy requires it; this
 * helper is for values the signed-in user owns.
 */
export function maskPhone(phone: string): string {
  const normalizedPhone = normalizeNigerianPhone(phone);
  if (normalizedPhone === null) {
    return phone;
  }
  const nationalNumber = normalizedPhone.slice(NIGERIA_COUNTRY_CODE.length + 1);
  return `+${NIGERIA_COUNTRY_CODE} ${nationalNumber.slice(0, 3)} ${MASK_CHARACTER.repeat(3)} ${nationalNumber.slice(6)}`;
}
