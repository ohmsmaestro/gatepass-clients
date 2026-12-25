import type { Schema } from "@gatepass/api-client";
import { formatRelativeDayAndTime } from "@gatepass/core";

type SupportConversation = Schema<"LandlordSupportConversation">;
type SupportMessage = Schema<"LandlordSupportMessage">;

export interface SupportMessageView {
  id: string;
  sender: SupportMessage["sender"];
  body: string;
  /** "Today, 2:14 pm" or "Fri 25 Dec, 11:58 pm". */
  sentAt: string;
}

/** The longest message the composer accepts. The contract names no limit. */
export const SUPPORT_MESSAGE_MAXIMUM_LENGTH = 2000;

/**
 * The messages of the chat, newest first (the list is drawn bottom-up).
 * `sentMessages` are the answers of this visit's sends: they are shown at
 * once, before the conversation is read again, and never twice.
 */
export function supportMessageViews(
  conversation: SupportConversation | null | undefined,
  sentMessages: readonly SupportMessage[],
  now: Date = new Date(),
): SupportMessageView[] {
  const messagesById = new Map<string, SupportMessage>();
  for (const message of [...sentMessages, ...(conversation?.messages ?? [])]) {
    messagesById.set(message.id, message);
  }
  return [...messagesById.values()]
    .sort(
      (firstMessage, secondMessage) =>
        Date.parse(secondMessage.at) - Date.parse(firstMessage.at),
    )
    .map((message) => ({
      id: message.id,
      sender: message.sender,
      body: message.body,
      sentAt: formatRelativeDayAndTime(message.at, now),
    }));
}

/** The words the composer would send, or `null` when there is nothing to send. */
export function supportMessageBody(draft: string): string | null {
  const trimmedDraft = draft.trim();
  return trimmedDraft === "" ? null : trimmedDraft;
}
