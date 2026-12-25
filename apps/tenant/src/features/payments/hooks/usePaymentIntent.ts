import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import {
  afterPaymentSettled,
  afterPowerPurchaseSettled,
} from "../../../data/invalidate";
import { queryKeys, staleTimes } from "../../../data/keys";
import { useIsOnline } from "../../../lib/connectivity";
import { useMoneyStateStore } from "../../../state/moneyState";
import {
  type PaymentIntent,
  cancelPayment,
  checkPayment,
  fetchPayment,
} from "../api/paymentsApi";
import { isSettledStatus, nextPollDelay } from "../model/paymentIntentWatch";

/**
 * Watches one payment until it settles (SYSTEM_DESIGN 7.1). The live
 * connection writes `payment.updated` into the same cache entry first;
 * `GET /tenant/payments/{id}` is the fallback, every 5 seconds for 2
 * minutes and then every 15, and at once when the app returns to the
 * foreground or the connection comes back.
 *
 * When the payment settles the pending pointer is cleared and everything
 * that shows money is read again. Where to go next is the screen's choice.
 */
export function usePaymentIntent(intentId: string) {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const isOnline = useIsOnline();
  const watchStartedAt = useRef(Date.now());

  const paymentQuery = useQuery({
    queryKey: queryKeys.payment(activeTenancyId ?? "", intentId),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.payment,
    queryFn: () => fetchPayment(apiClient, intentId),
    refetchInterval: (query) =>
      nextPollDelay(query.state.data, watchStartedAt.current, Date.now()),
  });
  const { refetch } = paymentQuery;
  const status = paymentQuery.data?.status;
  const isSettled = status !== undefined && isSettledStatus(status);

  // Back in the foreground: ask at once instead of waiting for the next poll.
  useEffect(() => {
    if (isSettled) {
      return undefined;
    }
    const subscription = AppState.addEventListener("change", (appState) => {
      if (appState === "active") {
        void refetch();
      }
    });
    return () => subscription.remove();
  }, [isSettled, refetch]);

  // The connection came back.
  const wasOnline = useRef(isOnline);
  useEffect(() => {
    if (isOnline && !wasOnline.current && !isSettled) {
      void refetch();
    }
    wasOnline.current = isOnline;
  }, [isOnline, isSettled, refetch]);

  // Settled: forget the pointer and refresh what shows money, once.
  const settledIntentId = useRef<string | null>(null);
  useEffect(() => {
    if (
      !isSettled ||
      activeTenancyId === null ||
      settledIntentId.current === intentId
    ) {
      return;
    }
    settledIntentId.current = intentId;
    useMoneyStateStore.getState().clearPendingPayment(intentId);
    void afterPaymentSettled(queryClient, activeTenancyId);
    void afterPowerPurchaseSettled(queryClient, activeTenancyId);
  }, [activeTenancyId, intentId, isSettled, queryClient]);

  return paymentQuery;
}

function usePaymentCacheWriter() {
  const queryClient = useQueryClient();
  return (intent: PaymentIntent) => {
    const tenancyId = useSessionStore.getState().activeTenancyId;
    if (tenancyId !== null) {
      queryClient.setQueryData(queryKeys.payment(tenancyId, intent.id), intent);
    }
  };
}

/** "I've sent the money": `POST /tenant/payments/{id}/check`. The answer replaces the watched payment. */
export function useCheckPayment() {
  const apiClient = useApiClient();
  const writePayment = usePaymentCacheWriter();
  return useMutation({
    mutationFn: (intentId: string) => checkPayment(apiClient, intentId),
    onSuccess: writePayment,
  });
}

/**
 * "Use another method": `POST /tenant/payments/{id}/cancel`. Throws
 * `PAYMENT_NOT_CANCELLABLE` when the money is already on its way; the
 * watcher then simply goes on.
 */
export function useCancelPayment() {
  const apiClient = useApiClient();
  const writePayment = usePaymentCacheWriter();
  return useMutation({
    mutationFn: (intentId: string) => cancelPayment(apiClient, intentId),
    onSuccess: writePayment,
  });
}
