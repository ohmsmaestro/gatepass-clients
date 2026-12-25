import type { Schema } from "@gatepass/api-client";

/**
 * `GET` · `PUT /estate/notification-preferences`: 205 · Settings —
 * Notification preferences. The matrix belongs to the signed-in person,
 * not to the estate; the platform leaves out rows the role cannot get.
 */
export type NotificationPreference = Schema<"EstateNotificationPreference">;
export type NotificationPreferenceList =
  Schema<"EstateNotificationPreferenceList">;

/** The three columns of the matrix, as the contract names them. */
export type NotificationChannel = "console" | "email" | "sms";
