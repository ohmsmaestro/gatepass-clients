import type { Schema } from "@gatepass/api-client";
import { useApiClient } from "@gatepass/mobile-shell";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toAppError } from "../../../shared/api/errors";
import { queryKeys } from "../../../shared/api/keys";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

/** How often an open chat looks for a reply. */
const REPLY_CHECK_INTERVAL_MILLISECONDS = 15_000;

/**
 * `GET /landlord/support/conversation`: the open support chat with its
 * messages. `null` when there is no conversation yet (the platform answers
 * 404): the chat then starts empty. Read again every 15 seconds while the
 * chat is on screen, so a reply appears without a push.
 */
export function useSupportConversation(isEnabled = true) {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  return useQuery({
    queryKey: queryKeys.supportConversation(landlordProfileId ?? ""),
    enabled: isEnabled && landlordProfileId !== null,
    refetchInterval: REPLY_CHECK_INTERVAL_MILLISECONDS,
    queryFn:
      async (): Promise<Schema<"LandlordSupportConversation"> | null> => {
        try {
          const { data: conversation } = await apiClient.GET(
            "/landlord/support/conversation",
            {
              params: {
                header: requireLandlordProfileHeader(landlordProfileId),
              },
            },
          );
          return conversation ?? null;
        } catch (thrownValue) {
          const error = toAppError(thrownValue);
          // No conversation yet is not a failure: the composer starts one.
          if (error.status === 404 || error.code === "NOT_FOUND") {
            return null;
          }
          throw error;
        }
      },
  });
}

interface SendSupportMessageInput {
  body: string;
  /** From `useSubmissionKey`: the same for every retry of the same message. */
  idempotencyKey: string;
}

/**
 * `POST /landlord/support/messages` with `Idempotency-Key`. Throws
 * `IDEMPOTENCY_KEY_REUSED`. Never retried automatically; a manual retry
 * reuses the key, so the message is not sent twice.
 */
export function useSendSupportMessage() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const landlordProfileId = useLandlordProfileId();
  return useMutation({
    retry: false,
    mutationFn: async ({ body, idempotencyKey }: SendSupportMessageInput) => {
      const { data: sentMessage } = await apiClient.POST(
        "/landlord/support/messages",
        {
          params: {
            header: {
              ...requireLandlordProfileHeader(landlordProfileId),
              "Idempotency-Key": idempotencyKey,
            },
          },
          body: { body },
        },
      );
      if (!sentMessage) {
        throw new Error("The support message answer was empty.");
      }
      return sentMessage;
    },
    onSuccess() {
      if (landlordProfileId !== null) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.supportConversation(landlordProfileId),
        });
      }
    },
  });
}
