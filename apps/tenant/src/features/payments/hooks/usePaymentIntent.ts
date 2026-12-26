import type { GatepassApiClient } from "@gatepass/api-client";
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import {
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import {
  afterPaymentSettled,
  afterPowerPurchaseSettled,
} from "../../../data/invalidate";
import { queryKeys, staleTimes } from "../../../data/keys";
import {
  amountBandOf,
  analytics,
  analyticsMethodOf,
} from "../../../lib/analytics";
import { useIsOnline } from "../../../lib/connectivity";
import { useMoneyStateStore } from "../../../state/moneyState";
import {
  type PaymentIntent,
  cancelPayment,
  checkPayment,
  fetchPayment,
} from "../api/paymentsApi";
import { isSettledStatus, nextPollDelay } from "../model/paymentIntentWatch";

/** Payments whose end was already reported, so two watchers report it once. */
const reportedIntentIds = new Set<string>();

const SETTLED_EVENTS = {
  SUCCEEDED: "payment_succeeded",
  FAILED: "payment_failed",
  EXPIRED: "payment_expired",
  CANCELLED: "payment_cancelled",
} as const;

/** The terminal event of a bills payment (an electricity payment reports as power events). */
function trackSettledPayment(intent: PaymentIntent, watchStartedAt: number) {
  if (intent.purpose === "POWER" || reportedIntentIds.has(intent.id)) {
    return;
  }
  const eventName =
    SETTLED_EVENTS[intent.status as keyof typeof SETTLED_EVENTS];
  if (eventName === undefined) {
    return;
  }
  reportedIntentIds.add(intent.id);
  analytics.track(eventName, {
    method:
      intent.method === undefined ? undefined : analyticsMethodOf(intent.method),
    amount_band: amountBandOf(intent.totalKobo),
    bill_count: intent.charges?.length,
    seconds_waiting: Math.round((Date.now() - watchStartedAt) / 1000),
    failure_code: intent.failure?.code,
  });
}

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
    if (paymentQuery.data !== undefined) {
      trackSettledPayment(paymentQuery.data, watchStartedAt.current);
    }
    useMoneyStateStore.getState().clearPendingPayment(intentId);
    void afterPaymentSettled(queryClient, activeTenancyId);
    void afterPowerPurchaseSettled(queryClient, activeTenancyId);
    // `paymentQuery.data` is read once, at the moment the payment settles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTenancyId, intentId, isSettled, queryClient]);

  return paymentQuery;
}

/**
 * Step 7 of the reconnect sequence: the payment under way is asked for
 * once (`GET /tenant/payments/{id}`), whatever screen is open. The answer
 * goes into the watched cache entry; the pointer stays until the pending
 * screen has shown where the payment ended.
 */
export async function pollPendingPayment(
  apiClient: GatepassApiClient,
  queryClient: QueryClient,
): Promise<void> {
  const { pendingPayment } = useMoneyStateStore.getState();
  const tenancyId = useSessionStore.getState().activeTenancyId;
  if (pendingPayment === null || pendingPayment.tenancyId !== tenancyId) {
    return;
  }
  await queryClient.fetchQuery({
    queryKey: queryKeys.payment(tenancyId, pendingPayment.intentId),
    staleTime: 0,
    queryFn: () => fetchPayment(apiClient, pendingPayment.intentId),
  });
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
