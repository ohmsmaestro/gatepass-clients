import type { GatepassApiClient } from "@gatepass/api-client";
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { type QueryClient, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { queryKeys, staleTimes } from "../../../data/keys";
import { useMoneyStateStore } from "../../../state/moneyState";
import { fetchPowerPurchase } from "../api/powerApi";
import { isSettledPurchase } from "../model/power";

/** The first minute after the screen opens: ask every 3 seconds. */
const FAST_POLL_WINDOW_MILLISECONDS = 60_000;
const FAST_POLL_INTERVAL_MILLISECONDS = 3_000;
/** After that, every 15 seconds until the token or the refund. */
const SLOW_POLL_INTERVAL_MILLISECONDS = 15_000;

/**
 * One electricity purchase: `GET /tenant/power/purchases/{id}`, asked again
 * every 3 seconds for a minute and then every 15 seconds until it is
 * delivered or refunded. A `power.updated` realtime event writes the same
 * cache entry, so the token can arrive before the next poll.
 */
export function usePowerPurchase(purchaseId: string | null) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const [openedAt] = useState(() => Date.now());
  return useQuery({
    queryKey: queryKeys.powerPurchase(activeTenancyId ?? "", purchaseId ?? ""),
    enabled: activeTenancyId !== null && purchaseId !== null,
    staleTime: staleTimes.powerPurchase,
    queryFn: () => fetchPowerPurchase(apiClient, purchaseId ?? ""),
    refetchInterval: (query) => {
      const purchase = query.state.data;
      if (purchase && isSettledPurchase(purchase)) {
        return false;
      }
      return Date.now() - openedAt < FAST_POLL_WINDOW_MILLISECONDS
        ? FAST_POLL_INTERVAL_MILLISECONDS
        : SLOW_POLL_INTERVAL_MILLISECONDS;
    },
  });
}

/**
 * Step 7 of the reconnect sequence: the electricity purchase whose token
 * has not arrived is asked for once (`GET /tenant/power/purchases/{id}`),
 * whatever screen is open. The answer goes into the watched cache entry.
 */
export async function pollPendingPowerPurchase(
  apiClient: GatepassApiClient,
  queryClient: QueryClient,
): Promise<void> {
  const { pendingPowerPurchase } = useMoneyStateStore.getState();
  const tenancyId = useSessionStore.getState().activeTenancyId;
  if (
    pendingPowerPurchase === null ||
    pendingPowerPurchase.tenancyId !== tenancyId
  ) {
    return;
  }
  await queryClient.fetchQuery({
    queryKey: queryKeys.powerPurchase(tenancyId, pendingPowerPurchase.purchaseId),
    staleTime: 0,
    queryFn: () =>
      fetchPowerPurchase(apiClient, pendingPowerPurchase.purchaseId),
  });
}
