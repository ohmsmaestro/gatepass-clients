import { useToast } from "@gatepass/mobile-ui";
import { useEffect, useRef, useState } from "react";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { serverNow } from "../../../lib/serverClock";
import { useMoneyStateStore } from "../../../state/moneyState";
import {
  endedWithoutSuccess,
  hasRunOut,
  secondsUntilExpiry,
} from "../model/paymentIntentWatch";
import { useCancelPayment, usePaymentIntent } from "./usePaymentIntent";
import { usePaymentRouting } from "./usePaymentRouting";

const ONE_SECOND = 1000;

/**
 * What the two waiting screens (37 and the USSD one) share: the watched
 * payment, the countdown on platform time, leaving for 38 / 39 / the token
 * view when the payment settles, and "Use another method".
 */
export function usePendingPaymentScreen(intentId: string) {
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const paymentQuery = usePaymentIntent(intentId);
  const cancelPayment = useCancelPayment();
  const { openSettled } = usePaymentRouting();
  const intent = paymentQuery.data;

  // Read once: the watcher forgets the pointer as soon as the payment settles.
  const pendingAtOpen = useRef(
    useMoneyStateStore.getState().pendingPayment,
  ).current;
  const purchaseId =
    pendingAtOpen?.intentId === intentId ? pendingAtOpen.purchaseId : undefined;
  const isPower =
    intent?.purpose === "POWER" ||
    (pendingAtOpen?.intentId === intentId && pendingAtOpen.context === "POWER");

  // The countdown ticks on the platform's clock, not the phone's.
  const [now, setNow] = useState(() => serverNow().getTime());
  const status = intent?.status;
  const isWaiting =
    status === "CREATED" ||
    status === "AWAITING_PAYMENT" ||
    status === "PROCESSING";
  useEffect(() => {
    if (!isWaiting) {
      return undefined;
    }
    const ticker = setInterval(
      () => setNow(serverNow().getTime()),
      ONE_SECOND,
    );
    return () => clearInterval(ticker);
  }, [isWaiting]);

  function leaveToCheckout() {
    if (isPower) {
      navigation.popTo("Power");
    } else {
      navigation.popTo("PayRent");
    }
  }

  // Settled: on to the receipt, the failure or the token; a cancelled
  // payment goes back to the checkout. An expired one stays here, unless
  // its money arrived late and is in the wallet (39 says so).
  const leaveToCheckoutRef = useRef(leaveToCheckout);
  leaveToCheckoutRef.current = leaveToCheckout;
  useEffect(() => {
    if (intent === undefined) {
      return;
    }
    if (intent.status === "SUCCEEDED" || endedWithoutSuccess(intent)) {
      openSettled(intent, purchaseId);
    } else if (intent.status === "CANCELLED") {
      leaveToCheckoutRef.current();
    }
    // Only a change of status, or of where the money is, moves the screen on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent?.status, intent?.notDebited]);

  function chooseAnotherMethod() {
    cancelPayment.mutate(intentId, {
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        showToast(
          appError.code === "PAYMENT_NOT_CANCELLABLE"
            ? copy.payments.transfer.notCancellable
            : generalErrorMessage(appError),
        );
      },
    });
  }

  return {
    paymentQuery,
    intent,
    isPower,
    /** The account or code can no longer be paid into. */
    isExpired: intent !== undefined && hasRunOut(intent, now),
    secondsLeft: intent === undefined ? 0 : secondsUntilExpiry(intent, now),
    chooseAnotherMethod,
    isCancelling: cancelPayment.isPending,
    leaveToCheckout,
  };
}
