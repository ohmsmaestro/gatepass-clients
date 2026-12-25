import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import {
  previewMarkAllNotificationsRead,
  previewMarkNotificationRead,
  previewNotifications,
} from "./notifications-preview";
import type {
  NotificationListResponse,
  NotificationQuery,
} from "@/api/interfaces/notifications";

/** Rows a page of the inbox holds; the platform's default. */
const NOTIFICATIONS_PAGE_SIZE = 25;

/** A page of the member's inbox by tab, newest first. Any role. */
function getNotificationsApi(notificationQuery: NotificationQuery) {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewNotifications(notificationQuery));
  }
  return handleRequest<NotificationListResponse>(() =>
    clientRequest().get("estate/notifications", {
      params: {
        category: notificationQuery.category,
        cursor: notificationQuery.cursor || undefined,
        limit: NOTIFICATIONS_PAGE_SIZE,
      },
    }),
  );
}

/** "Mark all read": every notification of the member, in every tab. */
function markAllNotificationsReadApi() {
  if (IS_DESIGN_PREVIEW) {
    previewMarkAllNotificationsRead();
    return designPreviewResponse<void>(undefined);
  }
  return handleRequest<void>(() =>
    clientRequest().post("estate/notifications/read-all"),
  );
}

/** Marks the notification that was opened as read. */
function markNotificationReadApi(notificationId: string) {
  if (IS_DESIGN_PREVIEW) {
    previewMarkNotificationRead(notificationId);
    return designPreviewResponse<void>(undefined);
  }
  return handleRequest<void>(() =>
    clientRequest().post(
      `estate/notifications/${encodeURIComponent(notificationId)}/read`,
    ),
  );
}

export {
  getNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
};
