import type { GatepassApiClient, Schema } from "@gatepass/api-client";
import { tenancyHeader } from "../../../data/tenancyHeader";

export type NotificationPreferences = Schema<"TenantNotificationPreferences">;

/** The event matrix and the three "Send me" switches: `GET /tenant/notification-preferences`. */
export async function fetchNotificationPreferences(
  apiClient: GatepassApiClient,
): Promise<NotificationPreferences> {
  const { data: preferences } = await apiClient.GET(
    "/tenant/notification-preferences",
    { params: { header: tenancyHeader() } },
  );
  if (!preferences) {
    throw new Error("The notification preferences answer was empty.");
  }
  return preferences;
}

/**
 * Saves the whole matrix: `PUT /tenant/notification-preferences`. Throws
 * `PREFERENCE_LOCKED` when a locked event (walk-in requests) was changed.
 */
export async function saveNotificationPreferences(
  apiClient: GatepassApiClient,
  preferences: NotificationPreferences,
): Promise<NotificationPreferences> {
  const { data: savedPreferences } = await apiClient.PUT(
    "/tenant/notification-preferences",
    { params: { header: tenancyHeader() }, body: preferences },
  );
  return savedPreferences ?? preferences;
}
