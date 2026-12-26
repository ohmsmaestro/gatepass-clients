import {
  formatDayAndMonth,
  formatNaira,
  formatPowerToken,
  maskMeterNumber,
} from "@gatepass/core";
import { copy } from "../../../copy/en";
import type { Disco, Meter, MeterType, PowerPurchase } from "../api/powerApi";

/** The preset tiles of 46, in kobo: ₦5,000, ₦10,000, ₦20,000, ₦50,000. */
export const PRESET_AMOUNTS_KOBO = [
  500_000, 1_000_000, 2_000_000, 5_000_000,
] as const;

/** The tile selected when the screen opens: ₦20,000. */
export const DEFAULT_AMOUNT_KOBO = 2_000_000;

/**
 * How often the platform tries the DisCo before it refunds (PRD: five),
 * for an answer that does not carry `maxAttempts`.
 */
export const MAXIMUM_VENDING_ATTEMPTS = 5;

/** The "5" of "attempt 2 of 5": the purchase's own `maxAttempts`. */
export function maximumAttemptsOf(purchase: PowerPurchase): number {
  return purchase.maxAttempts ?? MAXIMUM_VENDING_ATTEMPTS;
}

/** The "2" of "attempt 2 of 5": at least 1, at most the purchase's maximum. */
export function shownAttemptOf(purchase: PowerPurchase): number {
  return Math.min(Math.max(purchase.attempt, 1), maximumAttemptsOf(purchase));
}

/** The DisCos in the order of the chips of 47. */
export const DISCOS = [
  "EKO",
  "IKEJA",
  "ABUJA",
  "IBADAN",
  "PORT_HARCOURT",
] as const satisfies readonly Disco[];

/** The meter types in the order of the segmented control of 47. */
export const METER_TYPES = [
  "PREPAID",
  "POSTPAID",
] as const satisfies readonly MeterType[];

/** "Eko DisCo" */
export function discoName(disco: Disco): string {
  return copy.power.discoName(copy.power.discoShortNames[disco]);
}

/** "Eko DisCo" of the meter, or "Your DisCo" when the meter is not saved any more. */
export function discoNameOfMeter(meter: Meter | undefined): string {
  return meter ? discoName(meter.disco) : copy.power.discoFallbackName;
}

/** "96.7 kWh": one decimal, as the design writes units. */
export function formatUnits(unitsKwh: number): string {
  return copy.power.units(unitsKwh.toFixed(1));
}

/** A purchase that will not change any more. */
export function isSettledPurchase(purchase: PowerPurchase): boolean {
  return purchase.status === "DELIVERED" || purchase.status === "REFUNDED";
}

/** What the user paid: the token value and the convenience fee. */
export function totalKoboOf(purchase: PowerPurchase): number {
  return purchase.amountKobo + purchase.feeKobo;
}

/** Newest first. */
function byNewest(first: PowerPurchase, second: PowerPurchase): number {
  return second.createdAt.localeCompare(first.createdAt);
}

/** The delivered purchases that carry a token, newest first. */
export function deliveredPurchases(
  purchases: readonly PowerPurchase[],
): PowerPurchase[] {
  return purchases
    .filter(
      (purchase) => purchase.status === "DELIVERED" && purchase.token !== null,
    )
    .sort(byNewest);
}

/** "98.4 kWh" of the newest delivered purchase of the meter, for "Last: …". */
export function lastUnitsOfMeter(
  purchases: readonly PowerPurchase[],
  meterId: string,
): string | null {
  const newestPurchase = deliveredPurchases(purchases).find(
    (purchase) => purchase.meterId === meterId && purchase.unitsKwh !== null,
  );
  return newestPurchase?.unitsKwh == null
    ? null
    : formatUnits(newestPurchase.unitsKwh);
}

/** "15 Dec · ₦20,000 · 98.4 kWh" */
export function recentTokenDetail(purchase: PowerPurchase): string {
  const dateText = formatDayAndMonth(purchase.deliveredAt ?? purchase.createdAt);
  const amountText = formatNaira(purchase.amountKobo);
  return purchase.unitsKwh === null
    ? `${dateText} · ${amountText}`
    : copy.power.buy.recentTokenDetail(
        dateText,
        amountText,
        formatUnits(purchase.unitsKwh),
      );
}

/** Whole seconds between paying and the token, for "Delivered in 6 s". */
export function deliveredInSeconds(purchase: PowerPurchase): number | null {
  if (purchase.deliveredAt === null) {
    return null;
  }
  const milliseconds =
    Date.parse(purchase.deliveredAt) - Date.parse(purchase.createdAt);
  return Number.isFinite(milliseconds) && milliseconds >= 0
    ? Math.max(1, Math.round(milliseconds / 1000))
    : null;
}

/** The token in groups of four digits: `["4821", "0937", …]`. */
export function tokenGroups(token: string): string[] {
  return formatPowerToken(token).split(" ");
}

/**
 * What "Read aloud" says, one entry per group: the digits one at a time
 * ("4, 8, 2, 1"), so each group is spoken with a pause after it.
 */
export function spokenTokenGroups(token: string): string[] {
  return tokenGroups(token).map((digitGroup) => digitGroup.split("").join(", "));
}

/** The text "Share" sends. */
export function tokenShareText(
  purchase: PowerPurchase,
  meter: Meter | undefined,
): string {
  const tokenText = formatPowerToken(purchase.token ?? "");
  const unitsText =
    purchase.unitsKwh === null
      ? formatNaira(purchase.amountKobo)
      : formatUnits(purchase.unitsKwh);
  return meter
    ? copy.power.token.shareText(
        maskMeterNumber(meter.meterNumber),
        tokenText,
        unitsText,
        purchase.reference,
      )
    : copy.power.token.shareTextNoMeter(
        tokenText,
        unitsText,
        purchase.reference,
      );
}

/** A saved meter with the same DisCo and number as the one being added. */
export function findSavedMeter(
  meters: readonly Meter[],
  disco: Disco,
  meterNumber: string,
): Meter | undefined {
  return meters.find(
    (meter) =>
      meter.disco === disco &&
      meter.meterNumber.replace(/\D/g, "") === meterNumber,
  );
}
