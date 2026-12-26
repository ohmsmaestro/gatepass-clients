/**
 * Bills, PayRent, PaymentAuth, PaymentMethodSheet, Transfer, UssdPending, PaySuccess, PaymentFailed, History, ReceiptDetail (34–41).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
import { Bills } from "./screens/Bills";
import { History } from "./screens/History";
import { PaymentAuth } from "./screens/PaymentAuth";
import { PaymentFailed } from "./screens/PaymentFailed";
import { PaymentMethodSheet } from "./screens/PaymentMethodSheet";
import { PayRent } from "./screens/PayRent";
import { PaySuccess } from "./screens/PaySuccess";
import { ReceiptDetail } from "./screens/ReceiptDetail";
import { Transfer } from "./screens/Transfer";
import { UssdPending } from "./screens/UssdPending";

export { PendingPaymentBanner } from "./components/PendingPaymentBanner";
export { pollPendingPayment } from "./hooks/usePaymentIntent";

/** Route name → screen, for the routes this feature has built. */
export const paymentsScreens = {
  Bills,
  PayRent,
  PaymentAuth,
  PaymentMethodSheet,
  TransferPending: Transfer,
  UssdPending,
  PaymentSuccess: PaySuccess,
  PaymentFailed,
  Payments: History,
  Receipt: ReceiptDetail,
} as const;
