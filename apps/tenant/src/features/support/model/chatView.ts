import { formatPowerToken, lagosDayKey } from "@gatepass/core";
import type { PickedPhoto } from "../../../lib/upload";
import type { SupportMessage } from "../api/supportApi";

/** A message typed on this phone that the platform has not stored yet. */
export interface OutgoingMessage {
  /** The `Idempotency-Key` of the message; also its key in the list. */
  idempotencyKey: string;
  body: string;
  photo: PickedPhoto | null;
  /** Kept once the photo is uploaded, so a retry does not upload it again. */
  photoFileId: string | null;
  status: "sending" | "failed";
  /** When it was typed, milliseconds. */
  createdAt: number;
}

export type ChatRow =
  | { kind: "day"; key: string; at: string | number }
  | { kind: "message"; key: string; message: SupportMessage }
  | { kind: "outgoing"; key: string; message: OutgoingMessage };

/**
 * The thread as rows: the platform's messages oldest first with a
 * separator at each new day, then what is still being sent from this phone.
 */
export function chatRows(
  messages: readonly SupportMessage[],
  outgoingMessages: readonly OutgoingMessage[],
): ChatRow[] {
  const rows: ChatRow[] = [];
  let lastDayKey: string | null = null;
  const addDay = (at: string | number) => {
    const dayKey = lagosDayKey(at);
    if (dayKey !== lastDayKey) {
      lastDayKey = dayKey;
      rows.push({ kind: "day", key: `day-${dayKey}`, at });
    }
  };
  const sortedMessages = [...messages].sort(
    (first, second) => Date.parse(first.at) - Date.parse(second.at),
  );
  for (const message of sortedMessages) {
    addDay(message.at);
    rows.push({ kind: "message", key: message.id, message });
  }
  for (const outgoingMessage of outgoingMessages) {
    addDay(outgoingMessage.createdAt);
    rows.push({
      kind: "outgoing",
      key: outgoingMessage.idempotencyKey,
      message: outgoingMessage,
    });
  }
  return rows;
}

export interface TokenCard {
  /** The card's own title, when it has one. */
  title: string | null;
  /** "4821 0937 5512 6604 2918". */
  formattedToken: string;
  /** The digits, for the clipboard. */
  token: string;
}

/**
 * The "Token delivered" card of a message. The contract leaves the card's
 * fields open, so a card counts as a token card when it carries a `token`
 * of digits.
 */
export function tokenCardOf(message: SupportMessage): TokenCard | null {
  const card = message.card;
  if (card === null || card === undefined) {
    return null;
  }
  const token = typeof card.token === "string" ? card.token.replace(/\s/g, "") : "";
  if (!/^\d{8,}$/.test(token)) {
    return null;
  }
  return {
    title: typeof card.title === "string" && card.title !== "" ? card.title : null,
    formattedToken: formatPowerToken(token),
    token,
  };
}

/** The words of a card the app does not know: its title and body, if any. */
export function genericCardText(message: SupportMessage): string | null {
  const card = message.card;
  if (card === null || card === undefined || tokenCardOf(message) !== null) {
    return null;
  }
  const cardWords = [card.title, card.body, card.reference].filter(
    (word): word is string => typeof word === "string" && word !== "",
  );
  return cardWords.length > 0 ? cardWords.join(" · ") : null;
}
