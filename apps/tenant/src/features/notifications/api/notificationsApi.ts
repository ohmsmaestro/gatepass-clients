import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

/**
 * The inbox requests as plain functions over the typed client; the hooks
 * wrap them with the query cache. Each acts in the active home
 * (`X-Tenancy-Id`) and throws `AppError` when the platform refuses.
 */
export type Notification = Schema<"TenantNotification">;
export type NotificationPage = Schema<"TenantNotificationListResponse">;
export type NotificationCategory = Notification["category"];

export const NOTIFICATIONS_PER_PAGE = 25;

/** One page of the inbox: `GET /tenant/notifications?category=`, with the unread count. */
export async function fetchNotificationPage(
  apiClient: GatepassApiClient,
  category: NotificationCategory | undefined,
  cursor?: string,
): Promise<NotificationPage> {
  const { data: notificationPage } = await apiClient.GET(
    "/tenant/notifications",
    {
      params: {
        header: tenancyHeader(),
        query: { category, cursor, limit: NOTIFICATIONS_PER_PAGE },
      },
    },
  );
  if (!notificationPage) {
    throw new Error("The notifications answer was empty.");
  }
  return notificationPage;
}

/** Opening a card: `POST /tenant/notifications/{id}/read`. */
export async function markNotificationRead(
  apiClient: GatepassApiClient,
  notificationId: string,
): Promise<void> {
  await apiClient.POST("/tenant/notifications/{id}/read", {
    params: { header: tenancyHeader(), path: { id: notificationId } },
  });
}

/** "Mark all read": `POST /tenant/notifications/read-all`. */
export async function markAllNotificationsRead(
  apiClient: GatepassApiClient,
): Promise<void> {
  await apiClient.POST("/tenant/notifications/read-all", {
    params: { header: tenancyHeader() },
  });
}
