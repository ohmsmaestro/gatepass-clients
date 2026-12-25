const MASK_CHARACTER = "•";

export const GATE_CODE_LENGTH = 6;
export const ONE_TIME_CODE_LENGTH = 6;
export const APP_PIN_LENGTH = 4;

/** Invite codes are three letters, a dash and four characters: `PLM-4K7Q`. */
export const INVITE_CODE_PATTERN = /^[A-Z]{3}-[A-Z0-9]{4}$/;
export const SIX_DIGIT_CODE_PATTERN = /^\d{6}$/;

function digitsOf(enteredText: string): string {
  return enteredText.replace(/\D/g, "");
}

/** Six-digit gate or one-time code in two groups: `482913` → `482 913`. */
export function formatSixDigitCode(code: string): string {
  const digitsOnly = digitsOf(code).slice(0, GATE_CODE_LENGTH);
  return digitsOnly.length > 3
    ? `${digitsOnly.slice(0, 3)} ${digitsOnly.slice(3)}`
    : digitsOnly;
}

export const formatGateCode = formatSixDigitCode;

/** `••• •••`, shown when a code is hidden. */
export function maskSixDigitCode(): string {
  return `${MASK_CHARACTER.repeat(3)} ${MASK_CHARACTER.repeat(3)}`;
}

export function isSixDigitCode(code: string): boolean {
  return SIX_DIGIT_CODE_PATTERN.test(code.replace(/\s/g, ""));
}

/**
 * Normalises a typed invite code to its canonical form:
 * `plm4k7q`, `PLM 4K7Q`, `plm-4k7q` → `PLM-4K7Q`.
 */
export function formatInviteCode(enteredCode: string): string {
  const cleanedCode = enteredCode
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 7);
  return cleanedCode.length > 3
    ? `${cleanedCode.slice(0, 3)}-${cleanedCode.slice(3)}`
    : cleanedCode;
}

export function isInviteCode(enteredCode: string): boolean {
  return INVITE_CODE_PATTERN.test(formatInviteCode(enteredCode));
}

function groupDigits(digitsOnly: string, groupSize: number): string {
  const digitGroups: string[] = [];
  for (
    let startIndex = 0;
    startIndex < digitsOnly.length;
    startIndex += groupSize
  ) {
    digitGroups.push(digitsOnly.slice(startIndex, startIndex + groupSize));
  }
  return digitGroups.join(" ");
}

/** 20-digit electricity token in fours: `4821 0937 5512 6604 2918`. */
export function formatPowerToken(token: string): string {
  return groupDigits(digitsOf(token), 4);
}

/** `4821 •••• 2918` */
export function maskPowerToken(token: string): string {
  const digitsOnly = digitsOf(token);
  return `${digitsOnly.slice(0, 4)} ${MASK_CHARACTER.repeat(4)} ${digitsOnly.slice(-4)}`;
}

/** Meter number in fours: `0451 2287 9910`. */
export function formatMeterNumber(meterNumber: string): string {
  return groupDigits(digitsOf(meterNumber), 4);
}

/** `••9910` */
export function maskMeterNumber(meterNumber: string): string {
  return `${MASK_CHARACTER.repeat(2)}${digitsOf(meterNumber).slice(-4)}`;
}

/** NUBAN account number in 3-3-4: `782 019 4556`. */
export function formatAccountNumber(accountNumber: string): string {
  const digitsOnly = digitsOf(accountNumber);
  return [digitsOnly.slice(0, 3), digitsOnly.slice(3, 6), digitsOnly.slice(6)]
    .filter((digitGroup) => digitGroup.length > 0)
    .join(" ");
}

/** `GTBank •••• 4821` */
export function maskAccountNumber(
  bankName: string,
  accountNumber: string,
): string {
  return `${bankName} ${MASK_CHARACTER.repeat(4)} ${digitsOf(accountNumber).slice(-4)}`;
}

export const NUBAN_LENGTH = 10;
/** BVN and NIN are both 11 digits. */
export const IDENTITY_NUMBER_LENGTH = 11;

/**
 * NUBAN account number while it is typed, grouped 4-4-2 as the landlord
 * payout form shows it: `0123454821` → `0123 4548 21`.
 */
export function formatNubanInput(enteredText: string): string {
  const digitsOnly = digitsOf(enteredText).slice(0, NUBAN_LENGTH);
  return [digitsOnly.slice(0, 4), digitsOnly.slice(4, 8), digitsOnly.slice(8)]
    .filter((digitGroup) => digitGroup.length > 0)
    .join(" ");
}

/** The ten digits of a typed NUBAN, or `null` while it is incomplete. */
export function parseNuban(enteredText: string): string | null {
  const digitsOnly = digitsOf(enteredText);
  return digitsOnly.length === NUBAN_LENGTH ? digitsOnly : null;
}

/** BVN or NIN while it is typed, grouped 4-4-3: `22141234093` → `2214 1234 093`. */
export function formatIdentityNumberInput(enteredText: string): string {
  const digitsOnly = digitsOf(enteredText).slice(0, IDENTITY_NUMBER_LENGTH);
  return [digitsOnly.slice(0, 4), digitsOnly.slice(4, 8), digitsOnly.slice(8)]
    .filter((digitGroup) => digitGroup.length > 0)
    .join(" ");
}

/** The eleven digits of a typed BVN or NIN, or `null` while it is incomplete. */
export function parseIdentityNumber(enteredText: string): string | null {
  const digitsOnly = digitsOf(enteredText);
  return digitsOnly.length === IDENTITY_NUMBER_LENGTH ? digitsOnly : null;
}

/** A complete BVN or NIN with the middle hidden: `2214 •••• 093`. */
export function maskIdentityNumber(identityNumber: string): string {
  const digitsOnly = digitsOf(identityNumber);
  return `${digitsOnly.slice(0, 4)} ${MASK_CHARACTER.repeat(4)} ${digitsOnly.slice(8, IDENTITY_NUMBER_LENGTH)}`;
}

/** `GTBank •••• 4821` from the last four digits the platform returns. */
export function maskAccountLastFour(
  bankName: string,
  lastFourDigits: string,
): string {
  return `${bankName} ${MASK_CHARACTER.repeat(4)} ${lastFourDigits}`;
}
