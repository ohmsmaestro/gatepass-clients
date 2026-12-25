const KOBO_PER_NAIRA = 100;
const NAIRA_SIGN = "₦";
const MINUS_SIGN = "−";
const PLUS_SIGN = "+";

interface FormatNairaOptions {
  /** Money coming in is written with a plus: `+₦1,800,000`. Zero has no sign. */
  signed?: boolean;
}

function groupThousands(wholeNumber: number): string {
  return String(wholeNumber).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

/**
 * Formats integer kobo as naira: `180000000` → `₦1,800,000`.
 * Kobo are shown only when they are not zero: `150050` → `₦1,500.50`.
 * A negative amount carries a minus (`−₦75,000`); with `{ signed: true }`
 * a positive one carries a plus (`+₦1,800,000`).
 * Grouping is done by hand so the output is identical on Hermes, V8 and
 * JavaScriptCore.
 */
export function formatNaira(
  amountKobo: number,
  { signed = false }: FormatNairaOptions = {},
): string {
  if (!Number.isFinite(amountKobo)) {
    return `${NAIRA_SIGN}0`;
  }
  const roundedKobo = Math.round(Math.abs(amountKobo));
  const wholeNaira = Math.floor(roundedKobo / KOBO_PER_NAIRA);
  const remainingKobo = roundedKobo % KOBO_PER_NAIRA;
  const positiveSign = signed && roundedKobo > 0 ? PLUS_SIGN : "";
  const sign = amountKobo < 0 && roundedKobo > 0 ? MINUS_SIGN : positiveSign;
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

export type RentFrequency = "YEARLY" | "QUARTERLY" | "MONTHLY";

/**
 * How the design writes a rent period after the amount:
 * `slash` "/ year", `short` "/ yr", `article` "a year", `tight` "/year".
 */
export type RentPeriodStyle = "slash" | "short" | "article" | "tight";

const RENT_PERIOD_WORDS: Record<
  RentFrequency,
  { full: string; short: string }
> = {
  YEARLY: { full: "year", short: "yr" },
  QUARTERLY: { full: "quarter", short: "qtr" },
  MONTHLY: { full: "month", short: "mo" },
};

/** `₦1,800,000 / year`, `₦9,600,000 / yr`, `₦1,800,000 a year`, `₦1,800,000/year`. */
export function formatRent(
  amountKobo: number,
  frequency: RentFrequency,
  style: RentPeriodStyle = "slash",
): string {
  const periodWords = RENT_PERIOD_WORDS[frequency];
  const amountText = formatNaira(amountKobo);
  if (style === "short") {
    return `${amountText} / ${periodWords.short}`;
  }
  if (style === "article") {
    return `${amountText} a ${periodWords.full}`;
  }
  if (style === "tight") {
    return `${amountText}/${periodWords.full}`;
  }
  return `${amountText} / ${periodWords.full}`;
}

/** Whole percent of `partKobo` in `wholeKobo`, 0 to 100: `58`. Zero when nothing is expected. */
export function percentOf(partKobo: number, wholeKobo: number): number {
  if (!(wholeKobo > 0) || !(partKobo > 0)) {
    return 0;
  }
  return Math.min(100, Math.round((partKobo / wholeKobo) * 100));
}

/**
 * Signed change of a new amount against the current one, to one decimal:
 * `+8.3%`, `−5%`. `null` when the amounts are equal or there is nothing to
 * compare with.
 */
export function formatPercentChange(
  newAmountKobo: number,
  currentAmountKobo: number,
): string | null {
  if (!(currentAmountKobo > 0) || newAmountKobo === currentAmountKobo) {
    return null;
  }
  const changePercent =
    ((newAmountKobo - currentAmountKobo) / currentAmountKobo) * 100;
  const roundedText = trimTrailingZeros(Math.abs(changePercent).toFixed(1));
  return `${changePercent > 0 ? "+" : MINUS_SIGN}${roundedText}%`;
}

/**
 * Splits an amount into equal parts in whole kobo; the remainder goes on
 * the first part: `splitIntoInstalments(100000, 3)` → `[33334, 33333, 33333]`.
 */
export function splitIntoInstalments(
  amountKobo: number,
  instalmentCount: number,
): number[] {
  const partCount = Math.max(1, Math.floor(instalmentCount));
  const equalPartKobo = Math.floor(amountKobo / partCount);
  const remainderKobo = amountKobo - equalPartKobo * partCount;
  return Array.from({ length: partCount }, (_, partPosition) =>
    partPosition === 0 ? equalPartKobo + remainderKobo : equalPartKobo,
  );
}

/** Deposit less the deductions, never below zero. */
export function refundAfterDeductions(
  depositKobo: number,
  deductionAmountsKobo: readonly number[],
): number {
  const deductedKobo = deductionAmountsKobo.reduce(
    (runningTotalKobo, deductionKobo) => runningTotalKobo + deductionKobo,
    0,
  );
  return Math.max(0, depositKobo - deductedKobo);
}
