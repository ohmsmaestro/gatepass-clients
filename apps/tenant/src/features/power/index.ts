/**
 * Power (form, pending, token, refunded), AddMeter, MeterSwitcherSheet (46, 47).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { AddMeter } from "./screens/AddMeter";
import { MeterSwitcherSheet } from "./screens/MeterSwitcherSheet";
import { Power } from "./screens/Power";
import { PowerPurchase } from "./screens/PowerPurchase";

export { useMeters, usePowerPurchases } from "./hooks/useMeters";
export { pollPendingPowerPurchase } from "./hooks/usePowerPurchase";
export type { Meter, PowerPurchase } from "./api/powerApi";

/** Route name → screen, for the routes this feature has built. */
export const powerScreens = {
  Power,
  PowerPurchase,
  AddMeter,
  MeterSwitcherSheet,
} as const;
