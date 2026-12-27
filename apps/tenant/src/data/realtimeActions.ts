import type { Schema } from "@gatepass/api-client";
import type { QueryClient } from "@tanstack/react-query";
import {
  afterBillsChanged,
  afterDisputeChanged,
  afterGateAccessChanged,
  afterGateActivity,
  afterNotificationsChanged,
  afterOffAppAnswered,
  afterPassChanged,
  afterPaymentSettled,
  afterPowerPurchaseSettled,
  afterTenancyTermsChanged,
} from "./invalidate";
import { noteProposalUpdated } from "../state/proposalUpdates";
import { queryKeys } from "./keys";

/**
 * What each live message does to the query cache (SYSTEM_DESIGN 9.1).
 * Messages are hints, never the only copy of a fact: a message either
 * places its small payload in the cache or marks the reads it touches as
 * stale. No component talks to the socket; this is the one mapping.
 */

/** The body of every live message (platform `RealtimeEnvelope`). */
export interface RealtimeMessage {
  id?: string;
  type: string;
  occurredAt?: string;
  data?: unknown;
}

type WalkInRequest = Schema<"TenantWalkInRequest">;
type Home = Schema<"TenantHome">;
type EventArrivals = Schema<"TenantEventArrivals">;
type EventArrival = EventArrivals["arrivals"][number];
type PaymentIntent = Schema<"TenantPaymentIntent">;
type PowerPurchase = Schema<"TenantPowerPurchase">;

/** `app` of a `notification.created` message meant for this app's inbox. */
const TENANT_APP = "TENANT";

/** The `category` of an inbox row about money. */
const MONEY_CATEGORY = "MONEY";

/** Statuses after which a payment intent does not change again. */
const SETTLED_PAYMENT_STATUSES: ReadonlySet<string> = new Set([
  "SUCCEEDED",
  "FAILED",
  "EXPIRED",
  "CANCELLED",
]);

/** Statuses after which an electricity purchase does not change again. */
const SETTLED_POWER_STATUSES: ReadonlySet<string> = new Set([
  "DELIVERED",
  "REFUNDED",
]);

/** Statuses in which a walk-in request still waits for an answer. */
const OPEN_WALK_IN_STATUSES: ReadonlySet<string> = new Set([
  "PENDING",
  "CALLING",
  "ESCALATED",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function textField(data: unknown, fieldName: string): string | undefined {
  if (!isRecord(data)) {
    return undefined;
  }
  const fieldValue = data[fieldName];
  return typeof fieldValue === "string" ? fieldValue : undefined;
}

/** Told when the estate pauses or resumes a home's gate access. */
type GateAccessListener = (tenancyId: string, isAccessPaused: boolean) => void;
let gateAccessListener: GateAccessListener | null = null;

/**
 * The signed-in app listens for `access.updated` so that what the phone
 * keeps outside the query cache (whether a pass may be signed offline)
 * follows the estate's decision. `null` when it stops listening.
 */
export function setGateAccessListener(
  listener: GateAccessListener | null,
): void {
  gateAccessListener = listener;
}

/**
 * `access.updated` → `{unitId, tenancyId, accessPaused, reasonLabel?,
 * untilAt?}` on the gate topic: the estate paused or resumed the home's
 * access. Every read that shows `suspended` is marked stale.
 */
function applyAccessUpdate(
  queryClient: QueryClient,
  activeTenancyId: string,
  data: unknown,
): void {
  const tenancyId = textField(data, "tenancyId") ?? activeTenancyId;
  void afterGateAccessChanged(queryClient, tenancyId);
  const isAccessPaused = isRecord(data) ? data.accessPaused : undefined;
  if (typeof isAccessPaused === "boolean") {
    gateAccessListener?.(tenancyId, isAccessPaused);
  }
}

/** Reads a frame body; anything that is not a typed message is dropped. */
export function parseRealtimeMessage(
  frameBody: string,
): RealtimeMessage | null {
  try {
    const parsedBody: unknown = JSON.parse(frameBody);
    if (!isRecord(parsedBody) || typeof parsedBody.type !== "string") {
      return null;
    }
    return {
      id: typeof parsedBody.id === "string" ? parsedBody.id : undefined,
      type: parsedBody.type,
      occurredAt:
        typeof parsedBody.occurredAt === "string"
          ? parsedBody.occurredAt
          : undefined,
      data: parsedBody.data,
    };
  } catch {
    return null;
  }
}

function isWalkInRequest(data: unknown): data is WalkInRequest {
  return (
    isRecord(data) &&
    typeof data.id === "string" &&
    typeof data.status === "string" &&
    typeof data.visitorName === "string" &&
    typeof data.callAt === "string"
  );
}

function isEventArrival(data: unknown): data is EventArrival {
  return (
    isRecord(data) &&
    typeof data.name === "string" &&
    typeof data.at === "string" &&
    typeof data.gate === "string"
  );
}

/**
 * `walkin.requested` / `walkin.updated`: the request itself is set, and
 * the Home card follows it (shown while it waits, with the outcome once
 * answered); Home is then re-read so the card leaves on the platform's word.
 */
function applyWalkIn(
  queryClient: QueryClient,
  tenancyId: string,
  data: unknown,
): void {
  if (isWalkInRequest(data)) {
    queryClient.setQueryData(queryKeys.walkInRequest(tenancyId, data.id), data);
    queryClient.setQueryData<Home>(queryKeys.home(tenancyId), (home) => {
      if (home === undefined) {
        return home;
      }
      const isShown = home.activeWalkIn?.id === data.id;
      if (!isShown && !OPEN_WALK_IN_STATUSES.has(data.status)) {
        return home;
      }
      return { ...home, activeWalkIn: data };
    });
  }
  void queryClient.invalidateQueries({ queryKey: queryKeys.home(tenancyId) });
  if (!isWalkInRequest(data) || !OPEN_WALK_IN_STATUSES.has(data.status)) {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.visitLists(tenancyId),
    });
  }
}

/** `event.arrival`: the row is put first in the arrivals list and the count goes up. */
function applyEventArrival(
  queryClient: QueryClient,
  tenancyId: string,
  data: unknown,
): void {
  const passId = textField(data, "passId");
  const arrival =
    isRecord(data) && isRecord(data.arrival) ? data.arrival : data;
  if (passId !== undefined && isEventArrival(arrival)) {
    queryClient.setQueryData<EventArrivals>(
      queryKeys.eventArrivals(tenancyId, passId),
      (eventArrivals) =>
        eventArrivals === undefined
          ? eventArrivals
          : {
              ...eventArrivals,
              admitted: eventArrivals.admitted + (arrival.partySize || 1),
              arrivals: [arrival, ...eventArrivals.arrivals],
            },
    );
    // The platform's list and count replace the guess.
    void queryClient.invalidateQueries({
      queryKey: queryKeys.eventArrivals(tenancyId, passId),
    });
    void queryClient.invalidateQueries({
      queryKey: queryKeys.pass(tenancyId, passId),
    });
    return;
  }
  // The pass is not named: every arrivals list and pass detail is re-read.
  void queryClient.invalidateQueries({
    queryKey: [...queryKeys.tenancy(tenancyId), "arrivals"],
  });
  void queryClient.invalidateQueries({
    queryKey: queryKeys.passDetails(tenancyId),
  });
}

function isPaymentIntent(data: unknown): data is PaymentIntent {
  return (
    isRecord(data) &&
    typeof data.id === "string" &&
    typeof data.status === "string" &&
    typeof data.totalKobo === "number" &&
    typeof data.feeKobo === "number" &&
    typeof data.expiresAt === "string"
  );
}

function isPowerPurchase(data: unknown): data is PowerPurchase {
  return (
    isRecord(data) &&
    typeof data.id === "string" &&
    typeof data.status === "string" &&
    typeof data.reference === "string" &&
    typeof data.meterId === "string" &&
    typeof data.amountKobo === "number" &&
    typeof data.attempt === "number"
  );
}

/**
 * `payment.updated`: a whole intent replaces the watched one; a partial
 * message (`{intentId, status}`) only marks it stale, so the watcher reads
 * it again. A settled payment refreshes everything that shows money.
 */
function applyPaymentUpdate(
  queryClient: QueryClient,
  tenancyId: string,
  data: unknown,
): void {
  const intentId = textField(data, "intentId") ?? textField(data, "id");
  if (isPaymentIntent(data)) {
    queryClient.setQueryData(queryKeys.payment(tenancyId, data.id), data);
  } else if (intentId !== undefined) {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.payment(tenancyId, intentId),
    });
  } else {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.payments(tenancyId),
    });
  }
  const status = textField(data, "status");
  if (status === undefined || SETTLED_PAYMENT_STATUSES.has(status)) {
    void afterPaymentSettled(queryClient, tenancyId);
    void queryClient.invalidateQueries({
      queryKey: queryKeys.notificationLists(tenancyId),
    });
  }
}

/** `power.updated`: the same for an electricity purchase (the token is never logged). */
function applyPowerUpdate(
  queryClient: QueryClient,
  tenancyId: string,
  data: unknown,
): void {
  const purchaseId = textField(data, "purchaseId") ?? textField(data, "id");
  if (isPowerPurchase(data)) {
    queryClient.setQueryData(queryKeys.powerPurchase(tenancyId, data.id), data);
  } else if (purchaseId !== undefined) {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.powerPurchase(tenancyId, purchaseId),
    });
  } else {
    void queryClient.invalidateQueries({
      queryKey: queryKeys.powerPurchaseDetails(tenancyId),
    });
  }
  const status = textField(data, "status");
  if (status === undefined || SETTLED_POWER_STATUSES.has(status)) {
    void afterPowerPurchaseSettled(queryClient, tenancyId);
  }
}

/**
 * Applies one message of `/topic/tenancies/{tenancyId}/gate`,
 * `/topic/tenancies/{tenancyId}/money`, `/user/queue/notifications` or
 * `/topic/support/{conversationId}` to the cache of that home. Unknown
 * types are ignored: a newer platform may send more than this build knows.
 */
export function applyRealtimeMessage(
  queryClient: QueryClient,
  tenancyId: string,
  message: RealtimeMessage,
): void {
  switch (message.type) {
    case "notification.created": {
      // The user's queue carries the rows of every app the person uses;
      // `app` says whose inbox the row belongs to (absent on older rows).
      const app = textField(message.data, "app");
      if (app === undefined || app === TENANT_APP) {
        void afterNotificationsChanged(queryClient, tenancyId);
        // A money notice (a new levy, a reminder, a receipt) means the
        // bills moved: no other message announces a newly billed levy.
        if (textField(message.data, "category") === MONEY_CATEGORY) {
          void afterBillsChanged(queryClient, tenancyId);
        }
      }
      return;
    }

    case "walkin.requested":
    case "walkin.updated":
      applyWalkIn(queryClient, tenancyId, message.data);
      return;

    case "visit.checked_in":
    case "visit.checked_out":
      void afterGateActivity(queryClient, tenancyId);
      return;

    case "pass.updated":
      // `{passId, status, displayStatus}` is not a whole pass: the detail
      // and the lists are re-read instead of patched.
      void afterPassChanged(queryClient, tenancyId);
      return;

    case "event.arrival":
      applyEventArrival(queryClient, tenancyId, message.data);
      return;

    case "access.updated":
      applyAccessUpdate(queryClient, tenancyId, message.data);
      return;

    case "proposal.updated": {
      const proposalId =
        textField(message.data, "proposalId") ?? textField(message.data, "id");
      if (proposalId !== undefined) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.proposal(tenancyId, proposalId),
        });
      }
      void afterTenancyTermsChanged(queryClient, tenancyId);
      // 13 waits on this to offer "Confirm tenancy" again (TEN-135).
      noteProposalUpdated();
      return;
    }

    case "payment.updated":
      applyPaymentUpdate(queryClient, tenancyId, message.data);
      return;

    case "offapp.recorded":
      void afterOffAppAnswered(queryClient, tenancyId);
      return;

    case "power.updated":
      applyPowerUpdate(queryClient, tenancyId, message.data);
      return;

    case "dispute.updated":
      void afterDisputeChanged(queryClient, tenancyId);
      return;

    case "message.created":
      void queryClient.invalidateQueries({
        queryKey: queryKeys.supportConversation(tenancyId),
      });
      return;

    default:
      // `export.ready` and anything newer: the export sheet polls its own job.
      return;
  }
}
