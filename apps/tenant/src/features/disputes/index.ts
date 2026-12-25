/**
 * Dispute, DisputeSent, ConfirmCash, CashConfirmed (42–45) and the
 * "recorded a payment" banner.
 *
 * Public surface of the feature: route registrations and the banner only.
 * Other features import from here, never from the folders below.
 */
import { CashConfirmed } from "./screens/CashConfirmed";
import { ConfirmCash } from "./screens/ConfirmCash";
import { Dispute } from "./screens/Dispute";
import { DisputeSent } from "./screens/DisputeSent";

export { OffAppPaymentBanner } from "./components/OffAppPaymentBanner";

/** Route name → screen, for the routes this feature has built. */
export const disputesScreens = {
  Dispute,
  DisputeSent,
  ConfirmCash,
  CashConfirmed,
} as const;
