import { createIdempotencyKey } from "@gatepass/api-client";
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { queryKeys, staleTimes } from "../../../data/keys";
import { useIsRealtimeConnected } from "../../../data/realtime";
import { type PickedPhoto, uploadPhoto } from "../../../lib/upload";
import {
  type SupportConversation,
  fetchAttachmentUrl,
  fetchSupportConversation,
  sendSupportMessage,
} from "../api/supportApi";
import type { OutgoingMessage } from "../model/chatView";

/** The thread is re-read this often while the live connection is down. */
const CHAT_REFRESH_MILLISECONDS = 10_000;
/** A read URL of a file lives a few minutes; it is asked for again after this. */
const ATTACHMENT_URL_STALE_MILLISECONDS = 4 * 60_000;

/**
 * The user's support thread: `GET /tenant/support/conversation`. Live
 * messages arrive as an invalidation from the realtime client; while that
 * connection is down the thread is re-read every 10 seconds on screen.
 */
export function useSupportConversation(options: { isOnScreen: boolean }) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const isRealtimeConnected = useIsRealtimeConnected();
  return useQuery({
    queryKey: queryKeys.supportConversation(activeTenancyId ?? ""),
    enabled: activeTenancyId !== null,
    staleTime: staleTimes.supportConversation,
    refetchInterval:
      options.isOnScreen && !isRealtimeConnected
        ? CHAT_REFRESH_MILLISECONDS
        : false,
    queryFn: () => fetchSupportConversation(apiClient),
  });
}

/** The read URL of an attached photo: `GET /tenant/files/{id}`. */
export function useAttachmentUrl(fileId: string | undefined) {
  const apiClient = useApiClient();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  return useQuery({
    queryKey: queryKeys.file(activeTenancyId ?? "", fileId ?? ""),
    enabled: activeTenancyId !== null && fileId !== undefined,
    staleTime: ATTACHMENT_URL_STALE_MILLISECONDS,
    gcTime: ATTACHMENT_URL_STALE_MILLISECONDS,
    retry: false,
    queryFn: () => fetchAttachmentUrl(apiClient, fileId ?? ""),
  });
}

/**
 * Sending from the composer. Each message gets its own `Idempotency-Key`
 * when it is typed and keeps it across retries, so "Tap to retry" can
 * never post it twice. A message stays in the list as "sending" or
 * "failed" until the platform has stored it; then the platform's copy
 * replaces it. A photo is uploaded first (`POST /tenant/files`) and its id
 * is kept, so a retry does not upload it again.
 */
export function useOutgoingMessages() {
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const [outgoingMessages, setOutgoingMessages] = useState<OutgoingMessage[]>(
    [],
  );

  const deliver = useCallback(
    async (outgoingMessage: OutgoingMessage) => {
      const update = (changes: Partial<OutgoingMessage>) =>
        setOutgoingMessages((currentMessages) =>
          currentMessages.map((message) =>
            message.idempotencyKey === outgoingMessage.idempotencyKey
              ? { ...message, ...changes }
              : message,
          ),
        );
      update({ status: "sending" });
      try {
        let photoFileId = outgoingMessage.photoFileId;
        if (outgoingMessage.photo !== null && photoFileId === null) {
          photoFileId = await uploadPhoto(
            apiClient,
            outgoingMessage.photo,
            "EVIDENCE",
          );
          update({ photoFileId });
        }
        const storedMessage = await sendSupportMessage(
          apiClient,
          outgoingMessage.body,
          photoFileId === null ? [] : [photoFileId],
          outgoingMessage.idempotencyKey,
        );
        const tenancyId = useSessionStore.getState().activeTenancyId;
        if (tenancyId !== null) {
          const conversationKey = queryKeys.supportConversation(tenancyId);
          queryClient.setQueryData<SupportConversation>(
            conversationKey,
            (cachedConversation) =>
              cachedConversation &&
              !cachedConversation.messages.some(
                (message) => message.id === storedMessage.id,
              )
                ? {
                    ...cachedConversation,
                    messages: [...cachedConversation.messages, storedMessage],
                  }
                : cachedConversation,
          );
          void queryClient.invalidateQueries({ queryKey: conversationKey });
        }
        setOutgoingMessages((currentMessages) =>
          currentMessages.filter(
            (message) =>
              message.idempotencyKey !== outgoingMessage.idempotencyKey,
          ),
        );
      } catch {
        // Whatever refused it, the bubble offers the retry.
        update({ status: "failed" });
      }
    },
    [apiClient, queryClient],
  );

  /** Queues a new message and sends it. */
  const send = useCallback(
    (body: string, photo: PickedPhoto | null) => {
      const outgoingMessage: OutgoingMessage = {
        idempotencyKey: createIdempotencyKey(),
        body,
        photo,
        photoFileId: null,
        status: "sending",
        createdAt: Date.now(),
      };
      setOutgoingMessages((currentMessages) => [
        ...currentMessages,
        outgoingMessage,
      ]);
      void deliver(outgoingMessage);
    },
    [deliver],
  );

  /** "Not sent. Tap to retry": the same message with the same key. */
  const retry = useCallback(
    (idempotencyKey: string) => {
      const failedMessage = outgoingMessages.find(
        (message) =>
          message.idempotencyKey === idempotencyKey &&
          message.status === "failed",
      );
      if (failedMessage) {
        void deliver(failedMessage);
      }
    },
    [deliver, outgoingMessages],
  );

  return { outgoingMessages, send, retry };
}
