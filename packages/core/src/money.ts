const KOBO_PER_NAIRA = 100;
const NAIRA_SIGN = "₦";
const MINUS_SIGN = "−";

function groupThousands(wholeNumber: number): string {
  return String(wholeNumber).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Formats integer kobo as naira: `180000000` → `₦1,800,000`.
 * Kobo are shown only when they are not zero: `150050` → `₦1,500.50`.
 * Grouping is done by hand so the output is identical on Hermes, V8 and
 * JavaScriptCore.
 */
export function formatNaira(amountKobo: number): string {
  if (!Number.isFinite(amountKobo)) {
    return `${NAIRA_SIGN}0`;
  }
  const roundedKobo = Math.round(Math.abs(amountKobo));
  const wholeNaira = Math.floor(roundedKobo / KOBO_PER_NAIRA);
  const remainingKobo = roundedKobo % KOBO_PER_NAIRA;
  const sign = amountKobo < 0 && roundedKobo > 0 ? MINUS_SIGN : "";
  const koboText =
    remainingKobo === 0 ? "" : `.${String(remainingKobo).padStart(2, "0")}`;
  return `${sign}${NAIRA_SIGN}${groupThousands(wholeNaira)}${koboText}`;
}

function trimTrailingZeros(decimalText: string): string {
  return decimalText.includes(".")
    ? decimalText.replace(/0+$/, "").replace(/\.$/, "")
    : decimalText;
}

/**
 * Compact form used only where the design draws it:
 * `₦85.5k`, `₦1.8m`, `₦1.65m`. Amounts under ₦1,000 use the full form.
 */
export function formatNairaCompact(amountKobo: number): string {
  const naira = Math.abs(amountKobo) / KOBO_PER_NAIRA;
  const sign = amountKobo < 0 ? MINUS_SIGN : "";
  if (naira >= 1_000_000_000) {
    return `${sign}${NAIRA_SIGN}${trimTrailingZeros((naira / 1_000_000_000).toFixed(2))}bn`;
  }
  if (naira >= 1_000_000) {
    return `${sign}${NAIRA_SIGN}${trimTrailingZeros((naira / 1_000_000).toFixed(2))}m`;
  }
  if (naira >= 1_000) {
    return `${sign}${NAIRA_SIGN}${trimTrailingZeros((naira / 1_000).toFixed(1))}k`;
  }
  return formatNaira(amountKobo);
}

/**
 * Parses what a person types into an amount field (`1,800,000` or
 * `1800000.50`) into integer kobo. Returns `null` when it is not an amount.
 */
export function parseNairaInput(enteredText: string): number | null {
  const cleanedText = enteredText.replace(/[₦,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleanedText)) {
    return null;
  }
  const [wholeText = "0", fractionText = ""] = cleanedText.split(".");
  return (
    Number(wholeText) * KOBO_PER_NAIRA + Number(fractionText.padEnd(2, "0"))
  );
}

/** Formats an amount field with commas while typing: `1800000` → `1,800,000`. */
export function formatNairaInput(enteredText: string): string {
  const digitsOnly = enteredText.replace(/\D/g, "");
  return digitsOnly === "" ? "" : groupThousands(Number(digitsOnly));
}
