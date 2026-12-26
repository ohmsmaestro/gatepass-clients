import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { afterWalkInAnswered } from "../../../data/invalidate";
import { queryKeys, staleTimes } from "../../../data/keys";
import { useIsRealtimeConnected } from "../../../data/realtime";
import { noteGateAccess } from "../../passes/shared";
import {
  decideWalkIn,
  fetchHome,
  fetchTenancies,
  homeAccessOf,
} from "../api/homeApi";

/** Without the live connection, Home is re-read this often while it is on screen. */
const HOME_REFRESH_MILLISECONDS = 30_000;
/** A walk-in request is time-boxed: without the live connection Home is re-read faster while one is open. */
const WALK_IN_REFRESH_MILLISECONDS = 5_000;

/**
 * Everything Home (16) draws: `GET /tenant/home`. Sections the caller may
 * not see are left out by the platform. Disabled without an active home.
 * Its `access` block is the source of the "gate access paused" banner.
 * Live messages keep it current (data/realtimeActions.ts); the intervals
 * are the fallback while the live connection is down.
 */
export function useHome(options?: { isOnScreen?: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const isOnScreen = options?.isOnScreen ?? true;
  const isRealtimeConnected = useIsRealtimeConnected();
  return useQuery({
    queryKey: queryKeys.home(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.home,
    refetchInterval: (query) => {
      if (!isOnScreen || isRealtimeConnected) {
        return false;
      }
      return query.state.data?.activeWalkIn
        ? WALK_IN_REFRESH_MILLISECONDS
        : HOME_REFRESH_MILLISECONDS;
    },
    queryFn: async () => {
      const home = await fetchHome(apiClient);
      // The platform's own word on whether the estate has paused the home's
      // gate access (TEN-219): the banners on Home and Passes and the
      // offline pass signer follow it. Refused passes, pushes and the live
      // `access.updated` message only move it between two reads of Home.
      const access = homeAccessOf(home);
      if (access !== undefined && activeTenancyId !== null) {
        await noteGateAccess(activeTenancyId, access.paused).catch(
          () => undefined,
        );
      }
      return home;
    },
  });
}

/** Every home of the signed-in user, for the unit switcher: `GET /tenant/tenancies`. */
export function useTenancies() {
  const apiClient = useApiClient();
  return useQuery({
    queryKey: queryKeys.tenancies(),
    staleTime: staleTimes.tenancies,
    queryFn: () => fetchTenancies(apiClient),
  });
}

/**
 * "Let in" / "Decline": `POST /tenant/walk-in-requests/{id}/decision` with
 * the `Idempotency-Key` of this answer, so a retry never decides twice.
 * Throws `WALKIN_ALREADY_DECIDED` and `WALKIN_EXPIRED` as `AppError`.
 */
export function useWalkInDecision() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      walkInRequestId,
      decision,
      idempotencyKey,
    }: {
      walkInRequestId: string;
      decision: "ALLOW" | "DECLINE";
      idempotencyKey: string;
    }) => decideWalkIn(apiClient, walkInRequestId, decision, idempotencyKey),
    onSettled() {
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        void afterWalkInAnswered(queryClient, tenancyId);
      }
    },
  });
}
