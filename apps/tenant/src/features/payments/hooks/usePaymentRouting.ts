import { useCallback } from "react";
import { useTenantNavigation } from "../../../app/navigation/routes";
import type { PaymentMethod } from "../../../state/moneyState";
import type { PaymentIntent } from "../api/paymentsApi";
import { endedWithoutSuccess } from "../model/paymentIntentWatch";

interface StartedPaymentRoute {
  intent: PaymentIntent;
  method: PaymentMethod;
  /** Set when the payment is for electricity. */
  purchaseId?: string;
  /** `replace` when the caller is a sheet or a result screen that must not stay under the next one. */
  transition: "push" | "replace";
}

/**
 * Where a payment goes next, in one place for the checkout, the PIN sheet,
 * the electricity method sheet and the pending screens:
 *
 * - still waiting → 37 (bank transfer) or the USSD waiting screen;
 * - paid → 38 for bills, the token view for electricity;
 * - failed, or ended with the money in the wallet → 39.
 */
export function usePaymentRouting() {
  const navigation = useTenantNavigation();

  /** A settled payment: called by the pending screens and by `openStarted`. */
  const openSettled = useCallback(
    (intent: PaymentIntent, purchaseId: string | undefined) => {
      if (endedWithoutSuccess(intent)) {
        navigation.replace("PaymentFailed", { intentId: intent.id });
        return;
      }
      if (purchaseId !== undefined) {
        navigation.replace("PowerPurchase", { purchaseId });
        return;
      }
      if (intent.purpose === "POWER") {
        // Paid for electricity, but the purchase is not known here.
        navigation.replace("Power");
        return;
      }
      navigation.replace("PaymentSuccess", { intentId: intent.id });
    },
    [navigation],
  );

  /** The answer of the call that started the payment. */
  const openStarted = useCallback(
    ({ intent, method, purchaseId, transition }: StartedPaymentRoute) => {
      if (intent.status === "SUCCEEDED" || endedWithoutSuccess(intent)) {
        openSettled(intent, purchaseId);
        return;
      }
      if (method === "WALLET") {
        // A wallet payment settles at once; the next screen waits the
        // moment it may still take.
        openSettled({ ...intent, status: "SUCCEEDED" }, purchaseId);
        return;
      }
      const routeName = method === "USSD" ? "UssdPending" : "TransferPending";
      if (transition === "replace") {
        navigation.replace(routeName, { intentId: intent.id });
      } else {
        navigation.navigate(routeName, { intentId: intent.id });
      }
    },
    [navigation, openSettled],
  );

  return { openStarted, openSettled };
}
