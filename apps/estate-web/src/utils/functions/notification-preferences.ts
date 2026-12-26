import type {
  NotificationChannel,
  NotificationPreference,
} from "@/api/interfaces/notification-preferences";
import { statusLabel } from "./status";

/** The columns of 205 · Settings — Notification preferences, in order. */
export const NOTIFICATION_CHANNELS: readonly {
  channel: NotificationChannel;
  heading: string;
}[] = [
  { channel: "console", heading: "In the console" },
  { channel: "email", heading: "Email" },
  { channel: "sms", heading: "SMS" },
];

/** Notification catalogue code → the row's words on the artboard. */
const EVENT_LABELS: Record<string, string> = {
  SOS_RAISED: "Emergency alerts from a gate",
  INCIDENT_RAISED: "New incident raised",
  GATE_PHONE_OFFLINE: "Gate phone offline over 15 minutes",
  ROSTER_GAP: "Gate has no guard on the roster",
  LANDLORD_JOINED: "Landlord joined or invite expired",
  LEVY_FULLY_PAID: "Bill fully paid",
  DAILY_SUMMARY: "Daily summary at 7 am",
  /* Rows the platform sends that are not on the artboard. */
  MONTHLY_REPORT: "Monthly report on the 1st",
  LEVY_LINE_PAID: "A bill was paid",
  /*
   * Always sent to estate managers; the platform does not list them as
   * rows today. Named here so they read properly if it ever does.
   */
  // Proposed copy
  TEAM_CHANGED: "Team member invited, changed or removed",
  // Proposed copy
  SETTLEMENT_ACCOUNT_CHANGED: "Estate account changed",
};

/**
 * The row title; a code this console does not know is read out plainly.
 * The platform sends one landlord row, "Landlord joined or invite
 * expired", as the artboard draws it.
 */
export function notificationEventLabel(eventType: string): string {
  return EVENT_LABELS[eventType] ?? statusLabel(eventType);
}

/** The grey line under a locked row. */
export function notificationEventNote(
  notificationPreference: NotificationPreference,
): string | null {
  if (!notificationPreference.locked) {
    return null;
  }
  return notificationPreference.eventType === "SOS_RAISED"
    ? "Always on for estate managers"
    : "Always on";
}
