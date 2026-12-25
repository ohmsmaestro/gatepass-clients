import type { ComponentType } from "react";
import type { LandlordRouteName } from "../../navigation/types";
import { LedgerScreen } from "./screens/LedgerScreen";
import { ReceiptScreen } from "./screens/ReceiptScreen";
import { RecordPaymentScreen } from "./screens/RecordPaymentScreen";

/**
 * Ledger, receipt and off-app payments (128–130).
 *
 * Public surface of the feature: route registrations and public hooks only.
 * Other features import from here, never from the folders below.
 */
export const ledgerScreens: Partial<Record<LandlordRouteName, ComponentType>> =
  {
    Ledger: LedgerScreen,
    Receipt: ReceiptScreen,
    RecordPayment: RecordPaymentScreen,
  };
