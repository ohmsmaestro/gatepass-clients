import clientRequest from "./client";
import { handleRequest } from "./client/request";
import { IS_DESIGN_PREVIEW, designPreviewResponse } from "./design-preview";
import type { NotificationPreferenceList } from "@/api/interfaces/notification-preferences";

/* Design preview: the rows of 205 · Settings — Notification preferences. */
let previewPreferences: NotificationPreferenceList = [
  {
    eventType: "SOS_RAISED",
    console: true,
    email: true,
    sms: true,
    locked: true,
  },
  {
    eventType: "INCIDENT_RAISED",
    console: true,
    email: true,
    sms: false,
    locked: false,
  },
  {
    eventType: "GATE_PHONE_OFFLINE",
    console: true,
    email: false,
    sms: true,
    locked: false,
  },
  {
    eventType: "ROSTER_GAP",
    console: true,
    email: true,
    sms: false,
    locked: false,
  },
  {
    eventType: "LANDLORD_JOINED",
    console: true,
    email: true,
    sms: false,
    locked: false,
  },
  {
    eventType: "LEVY_FULLY_PAID",
    console: true,
    email: false,
    sms: false,
    locked: false,
  },
  {
    eventType: "DAILY_SUMMARY",
    console: false,
    email: true,
    sms: false,
    locked: false,
  },
];

/** What the signed-in person is told about, per event and channel. Any role. */
function getNotificationPreferencesApi() {
  if (IS_DESIGN_PREVIEW) {
    return designPreviewResponse(previewPreferences);
  }
  return handleRequest<NotificationPreferenceList>(() =>
    clientRequest().get("estate/notification-preferences"),
  );
}

/**
 * Replaces the whole matrix. `PREFERENCE_LOCKED` when a locked row
 * (emergency alerts) was changed.
 */
function updateNotificationPreferencesApi(
  notificationPreferences: NotificationPreferenceList,
) {
  if (IS_DESIGN_PREVIEW) {
    previewPreferences = notificationPreferences;
    return designPreviewResponse(previewPreferences);
  }
  return handleRequest<NotificationPreferenceList>(() =>
    clientRequest().put(
      "estate/notification-preferences",
      notificationPreferences,
    ),
  );
}

export { getNotificationPreferencesApi, updateNotificationPreferencesApi };
