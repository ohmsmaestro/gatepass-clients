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
  LANDLORD_INVITE_EXPIRED: "Landlord invite expired",
  MONTHLY_REPORT: "Monthly report on the 1st",
  LEVY_LINE_PAID: "A bill was paid",
};

/**
 * The row title; a code this console does not know is read out plainly.
 * The artboard draws one row, "Landlord joined or invite expired". The
 * platform keeps the two events as two rows, so when it sends the
 * expired-invite row as well, the joined row is titled for itself.
 */
export function notificationEventLabel(
  eventType: string,
  notificationPreferences: readonly NotificationPreference[] = [],
): string {
  const hasInviteExpiredRow = notificationPreferences.some(
    (notificationPreference) =>
      notificationPreference.eventType === "LANDLORD_INVITE_EXPIRED",
  );
  if (eventType === "LANDLORD_JOINED" && hasInviteExpiredRow) {
    return "Landlord joined";
  }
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
