import { firstNameOf } from "@gatepass/core";
import {
  useApiClient,
  useSessionStore,
  useSubmissionKey,
} from "@gatepass/mobile-shell";
import { useCountdown } from "@gatepass/mobile-ui";
import { useIsFocused } from "@react-navigation/native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { copy } from "../../../copy/en";
import { afterWalkInAnswered } from "../../../data/invalidate";
import { queryKeys, staleTimes } from "../../../data/keys";
import { useIsRealtimeConnected } from "../../../data/realtime";
import { analytics } from "../../../lib/analytics";
import { toAppError } from "../../../lib/errors";
import { serverNow } from "../../../lib/serverClock";
import { decideWalkIn } from "../../home/shared";
import { fetchWalkInRequest } from "../api/gateApi";
import {
  type WalkInDecision,
  type WalkInOutcome,
  type WalkInPhase,
  type WalkInRequest,
  isAnnouncedSecond,
  outcomeFromErrorCode,
  outcomeFromRequest,
  walkInPhase,
} from "../model/walkInState";

/** An open request is re-read this often while no live message can announce a change. */
const POLL_WITHOUT_REALTIME_MILLISECONDS = 5_000;
/** With the live connection up, messages are hints: the request is still re-read now and then. */
const POLL_WITH_REALTIME_MILLISECONDS = 20_000;

/**
 * One walk-in request: `GET /tenant/walk-in-requests/{id}`, re-read while
 * it is undecided so an answer from the lock screen, the call keypad or a
 * household member shows here too.
 */
export function useWalkInRequest(walkInRequestId: string | undefined) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const isRealtimeConnected = useIsRealtimeConnected();
  return useQuery({
    queryKey: queryKeys.walkInRequest(
      activeTenancyId ?? "",
      walkInRequestId ?? "",
    ),
    enabled: activeTenancyId !== null && walkInRequestId !== undefined,
    staleTime: staleTimes.walkInRequest,
    retry: false,
    refetchInterval: (query) => {
      const walkInRequest = query.state.data;
      if (
        walkInRequest === undefined ||
        outcomeFromRequest(walkInRequest, "", serverNow().getTime()) !== null
      ) {
        return false;
      }
      return isRealtimeConnected
        ? POLL_WITH_REALTIME_MILLISECONDS
        : POLL_WITHOUT_REALTIME_MILLISECONDS;
    },
    queryFn: () => fetchWalkInRequest(apiClient, walkInRequestId ?? ""),
  });
}

/**
 * Whole seconds until a time on the platform's clock. The phone's clock
 * may be wrong, so the target is moved by the known offset first:
 * remaining = `callAt − (Date.now() + serverOffset)`.
 */
export function useServerCountdown(serverTimeText: string | undefined): number {
  const serverTarget =
    serverTimeText === undefined ? Number.NaN : Date.parse(serverTimeText);
  const clockOffset = serverNow().getTime() - Date.now();
  // Rounded so the target is stable between renders.
  const phoneTarget = Number.isNaN(serverTarget)
    ? null
    : serverTarget - Math.round(clockOffset / 1000) * 1000;
  return useCountdown(phoneTarget);
}

export interface WalkInAnswer {
  /** `null` while the request can still be answered. */
  outcome: WalkInOutcome | null;
  phase: WalkInPhase;
  /** Seconds until the automated call. */
  secondsUntilCall: number;
  decide: (decision: WalkInDecision) => void;
  /** The decision being sent, if any. */
  pendingDecision: WalkInDecision | null;
  /** The decision that could not be sent (network); tap to send it again. */
  failedDecision: WalkInDecision | null;
}

/**
 * The decision logic of a walk-in request, shared by the Home card and
 * the request view: counts down to `callAt` on the platform's clock, sends
 * "Let in" / "Decline" with the `Idempotency-Key` of this answer (a retry
 * never decides twice) and settles on the outcome. Never optimistic: the
 * outcome appears only when the platform has answered.
 */
export function useWalkInAnswer(
  walkInRequest: WalkInRequest,
  /** Where the answer is given from, for analytics. */
  surface: "home_card" | "request_view" = "request_view",
): WalkInAnswer {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const { keyFor } = useSubmissionKey();
  const viewerFirstName = useSessionStore((session) =>
    session.user ? firstNameOf(session.user.firstName) : "",
  );
  // Home's card and the request view can both be mounted: only the one on
  // screen reads the countdown out.
  const isFocused = useIsFocused();
  const [localOutcome, setLocalOutcome] = useState<WalkInOutcome | null>(null);
  const [failedDecision, setFailedDecision] = useState<WalkInDecision | null>(
    null,
  );

  const secondsUntilCall = useServerCountdown(walkInRequest.callAt);
  // Ticks the screen over the household and expiry times as well.
  useServerCountdown(walkInRequest.householdAt);
  useServerCountdown(walkInRequest.expiresAt);

  // When this card or view first showed the request, for `seconds_to_answer`.
  const [shownAt] = useState(() => Date.now());
  useEffect(() => {
    analytics.track("walkin_received", { surface });
  }, [surface, walkInRequest.id]);
  const trackAnswer = (
    decision: WalkInDecision,
    result: "ok" | "already_decided" | "expired" | "failed",
  ) =>
    analytics.track("walkin_answered", {
      surface,
      decision: decision === "ALLOW" ? "approved" : "denied",
      seconds_to_answer: Math.round((Date.now() - shownAt) / 1000),
      result,
    });

  const decisionMutation = useMutation({
    mutationFn: ({
      decision,
      idempotencyKey,
    }: {
      decision: WalkInDecision;
      idempotencyKey: string;
    }) =>
      // The request itself lives with Home's requests; one function sends it.
      decideWalkIn(apiClient, walkInRequest.id, decision, idempotencyKey),
    onSuccess(answeredRequest) {
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null && answeredRequest) {
        queryClient.setQueryData(
          queryKeys.walkInRequest(tenancyId, walkInRequest.id),
          answeredRequest,
        );
      }
    },
    onSettled() {
      const tenancyId = useSessionStore.getState().activeTenancyId;
      if (tenancyId !== null) {
        void afterWalkInAnswered(queryClient, tenancyId);
        void queryClient.invalidateQueries({
          queryKey: queryKeys.walkInRequest(tenancyId, walkInRequest.id),
        });
      }
    },
  });

  function decide(decision: WalkInDecision) {
    setFailedDecision(null);
    decisionMutation.mutate(
      {
        decision,
        idempotencyKey: keyFor({ id: walkInRequest.id, decision }),
      },
      {
        onSuccess() {
          trackAnswer(decision, "ok");
          setLocalOutcome({
            kind: decision === "ALLOW" ? "allowed" : "declined",
            by: "you",
          });
        },
        onError(thrownValue) {
          const errorCode = toAppError(thrownValue).code;
          trackAnswer(
            decision,
            errorCode === "WALKIN_ALREADY_DECIDED"
              ? "already_decided"
              : errorCode === "WALKIN_EXPIRED"
                ? "expired"
                : "failed",
          );
          const refusedOutcome = outcomeFromErrorCode(errorCode);
          if (refusedOutcome !== null) {
            setLocalOutcome(refusedOutcome);
          } else {
            setFailedDecision(decision);
          }
        },
      },
    );
  }

  const serverTime = serverNow().getTime();
  const storedOutcome = outcomeFromRequest(
    walkInRequest,
    viewerFirstName,
    serverTime,
  );
  // "Already answered" gives way to who answered once the request is re-read.
  const outcome =
    localOutcome?.kind === "alreadyAnswered" &&
    storedOutcome !== null &&
    storedOutcome.kind !== "ended"
      ? storedOutcome
      : (localOutcome ?? storedOutcome);
  const isOpen = outcome === null;

  // Screen readers hear the countdown every 15 seconds, not every second.
  useEffect(() => {
    if (isOpen && isFocused && isAnnouncedSecond(secondsUntilCall)) {
      AccessibilityInfo.announceForAccessibility(
        copy.gate.walkIn.countdownAnnouncement(secondsUntilCall),
      );
    }
  }, [isOpen, isFocused, secondsUntilCall]);

  return {
    outcome,
    phase: walkInPhase(walkInRequest, serverTime),
    secondsUntilCall,
    decide,
    pendingDecision: decisionMutation.isPending
      ? (decisionMutation.variables?.decision ?? null)
      : null,
    failedDecision,
  };
}
