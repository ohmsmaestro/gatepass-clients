import type { Schema } from "@gatepass/api-client";

/**
 * `GET /estate/notifications`: 161 · Notifications panel. The inbox of
 * the signed-in member, newest first, read a page at a time by cursor.
 */
export type NotificationListResponse = Schema<"EstateNotificationListResponse">;
export type ConsoleNotification = Schema<"EstateNotification">;
export type NotificationCategory = ConsoleNotification["category"];

/** The drawer's tabs (`category`). */
export type NotificationTab = "ALL" | "SECURITY" | "PEOPLE" | "MONEY";

export interface NotificationQuery {
  category: NotificationTab;
  /** `nextCursor` of the page before; empty for the first page. */
  cursor: string;
}
