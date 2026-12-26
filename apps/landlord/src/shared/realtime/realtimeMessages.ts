import type { QueryClient, QueryKey } from "@tanstack/react-query";
import {
  afterNotificationsChanged,
  afterPushReceived,
} from "../api/invalidate";
import { queryKeys } from "../api/keys";

/**
 * What each live message does to the query cache (SYSTEM_DESIGN section
 * 10, "Realtime hints"). A message is a hint and never data: nothing of
 * its payload is shown or written to the cache; it only marks the reads it
 * touches as stale, and the screens ask the platform again.
 */

/** The body of every live message (platform `RealtimeEnvelope`). */
export interface RealtimeMessage {
  type: string;
  data?: unknown;
}

/** `app` of a `notification.created` message meant for this app's inbox. */
const LANDLORD_APP = "LANDLORD";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function textField(data: unknown, fieldName: string): string | undefined {
  if (!isRecord(data)) {
    return undefined;
  }
  const fieldValue = data[fieldName];
  return typeof fieldValue === "string" && fieldValue.length > 0
    ? fieldValue
    : undefined;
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
    return { type: parsedBody.type, data: parsedBody.data };
  } catch {
    return null;
  }
}

function invalidateAll(
  queryClient: QueryClient,
  keyPrefixes: readonly QueryKey[],
): void {
  for (const queryKey of keyPrefixes) {
    void queryClient.invalidateQueries({ queryKey });
  }
}

/**
 * Applies one message of `/topic/landlords/{profileId}` or
 * `/user/queue/notifications` to the cache of that landlord profile.
 * The landlord topic's types are the platform's `payment.received`
 * (`LandlordPaymentReceivedMessage`), `settlement.updated`
 * (`LandlordSettlementUpdatedMessage`), `invite.updated`
 * (`LandlordInviteUpdatedMessage`), `proposal.updated`
 * (`LandlordProposalUpdatedMessage`), `offapp.answered`
 * (`LandlordOffAppAnsweredMessage`) and `dispute.updated`.
 * Unknown types are ignored without a word: a newer platform may send more
 * than this build knows.
 */
export function applyRealtimeMessage(
  queryClient: QueryClient,
  landlordProfileId: string,
  message: RealtimeMessage,
): void {
  const dashboard = queryKeys.dashboard(landlordProfileId);
  const ledger = queryKeys.ledgerLists(landlordProfileId);
  const units = queryKeys.unitDetails(landlordProfileId);
  const properties = queryKeys.propertyDetails(landlordProfileId);

  switch (message.type) {
    case "notification.created": {
      // The user's queue carries the rows of every app the person uses;
      // `app` says whose inbox the row belongs to (absent on older rows).
      const app = textField(message.data, "app");
      if (app !== undefined && app !== LANDLORD_APP) {
        return;
      }
      // The row's own type says what else changed (as a foreground push does).
      const notificationType = textField(message.data, "type");
      if (notificationType === undefined) {
        void afterNotificationsChanged(queryClient, landlordProfileId);
      } else {
        void afterPushReceived(
          queryClient,
          landlordProfileId,
          notificationType,
        );
      }
      return;
    }

    case "payment.received":
      invalidateAll(queryClient, [
        dashboard,
        ledger,
        units,
        properties,
        queryKeys.properties(landlordProfileId),
        queryKeys.tenancyLists(landlordProfileId),
        queryKeys.notifications(landlordProfileId),
      ]);
      return;

    case "settlement.updated":
      invalidateAll(queryClient, [
        queryKeys.settlementLists(landlordProfileId),
        dashboard,
        queryKeys.payoutAccount(landlordProfileId),
        queryKeys.receipts(landlordProfileId),
      ]);
      return;

    case "dispute.updated": {
      // `{disputeId, reference, status}`: only the id is read, to name the key.
      const disputeId = textField(message.data, "disputeId");
      invalidateAll(queryClient, [
        disputeId === undefined
          ? queryKeys.disputes(landlordProfileId)
          : queryKeys.dispute(landlordProfileId, disputeId),
        dashboard,
        ledger,
        units,
        queryKeys.receipts(landlordProfileId),
      ]);
      return;
    }

    case "invite.updated":
      invalidateAll(queryClient, [
        queryKeys.tenantInvites(landlordProfileId),
        properties,
        queryKeys.properties(landlordProfileId),
        units,
        queryKeys.unitLists(landlordProfileId),
        dashboard,
        queryKeys.account(landlordProfileId),
      ]);
      return;

    case "proposal.updated":
      invalidateAll(queryClient, [
        queryKeys.tenancies(landlordProfileId),
        units,
        dashboard,
      ]);
      return;

    case "offapp.answered":
      invalidateAll(queryClient, [
        ledger,
        units,
        queryKeys.tenancyLists(landlordProfileId),
        dashboard,
      ]);
      return;

    default:
      // `export.ready` (the export hook polls its own job) and anything newer.
      return;
  }
}

/**
 * The live connection is up (again): messages are hints, never the only
 * copy, so everything on screen for this profile is read again.
 */
export function afterRealtimeConnected(
  queryClient: QueryClient,
  landlordProfileId: string,
): Promise<void> {
  return queryClient.invalidateQueries({
    queryKey: queryKeys.landlord(landlordProfileId),
    refetchType: "active",
  });
}
