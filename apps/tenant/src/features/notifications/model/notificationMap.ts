import type { Schema } from "@gatepass/api-client";
import type { TenantAction } from "../../../lib/access";

/**
 * 57 · Notifications: the designed rows and the catalogue codes each one
 * switches (SYSTEM_DESIGN 7.2.1). A row switches every code of its group
 * together.
 */
export type NotificationPreferences = Schema<"TenantNotificationPreferences">;
export type PreferenceEvent = NotificationPreferences["events"][number];
export type PreferenceEventType = PreferenceEvent["eventType"];
export type SendMeChannel = keyof NotificationPreferences["channels"];

export type PreferenceRowKey =
  | "visitorMoves"
  | "walkIn"
  | "staffCheckIn"
  | "rentReminders"
  | "receipts"
  | "lowPower";

export interface PreferenceRow {
  key: PreferenceRowKey;
  section: "gate" | "money";
  eventTypes: readonly PreferenceEventType[];
  /** Always on: gate requests cannot be turned off. */
  isLocked: boolean;
  /** What a household member must be allowed to do to see the row; the owner sees all. */
  requiredAction: TenantAction;
}

export const PREFERENCE_ROWS: readonly PreferenceRow[] = [
  {
    key: "visitorMoves",
    section: "gate",
    eventTypes: ["VISITOR_ARRIVED", "VISITOR_LEFT"],
    isLocked: false,
    requiredAction: "passes.manage",
  },
  {
    key: "walkIn",
    section: "gate",
    eventTypes: ["WALKIN_REQUEST", "WALKIN_CALL", "WALKIN_HOUSEHOLD"],
    isLocked: true,
    requiredAction: "walkIn.answer",
  },
  {
    key: "staffCheckIn",
    section: "gate",
    eventTypes: ["STAFF_CHECKIN"],
    isLocked: false,
    requiredAction: "passes.manage",
  },
  {
    key: "rentReminders",
    section: "money",
    eventTypes: ["RENT_REMINDER", "RENT_LATE_REMINDER"],
    isLocked: false,
    requiredAction: "payments.make",
  },
  {
    key: "receipts",
    section: "money",
    eventTypes: ["PAYMENT_RECEIVED", "LEVY_PAID", "POWER_TOKEN"],
    isLocked: false,
    requiredAction: "power.buy",
  },
  {
    key: "lowPower",
    section: "money",
    eventTypes: ["LOW_POWER"],
    isLocked: false,
    requiredAction: "power.buy",
  },
];

function eventsOfRow(
  preferences: NotificationPreferences,
  row: PreferenceRow,
): PreferenceEvent[] {
  return preferences.events.filter((event) =>
    row.eventTypes.includes(event.eventType),
  );
}

/** A row the platform marks locked, or the design does, cannot be switched. */
export function isRowLocked(
  preferences: NotificationPreferences,
  row: PreferenceRow,
): boolean {
  return (
    row.isLocked || eventsOfRow(preferences, row).some((event) => event.locked)
  );
}

/**
 * A row is on while any of its codes still pushes. Locked rows are always
 * on; a row the platform has not listed yet reads as on (its default).
 */
export function isRowOn(
  preferences: NotificationPreferences,
  row: PreferenceRow,
): boolean {
  if (isRowLocked(preferences, row)) {
    return true;
  }
  const events = eventsOfRow(preferences, row);
  return events.length === 0 || events.some((event) => event.channels.push);
}

/**
 * The matrix with a row switched: every code of the row gets the same
 * push setting; codes the platform has not listed yet are added.
 */
export function withRowSwitched(
  preferences: NotificationPreferences,
  row: PreferenceRow,
  isOn: boolean,
): NotificationPreferences {
  const listedTypes = new Set(preferences.events.map((event) => event.eventType));
  const switchedEvents = preferences.events.map((event) =>
    row.eventTypes.includes(event.eventType)
      ? { ...event, channels: { ...event.channels, push: isOn } }
      : event,
  );
  const addedEvents: PreferenceEvent[] = row.eventTypes
    .filter((eventType) => !listedTypes.has(eventType))
    .map((eventType) => ({
      eventType,
      channels: { push: isOn, sms: true, whatsapp: true, email: true },
      locked: false,
    }));
  return { ...preferences, events: [...switchedEvents, ...addedEvents] };
}

/** The matrix with one "Send me" channel switched. */
export function withChannelSwitched(
  preferences: NotificationPreferences,
  channel: SendMeChannel,
  isOn: boolean,
): NotificationPreferences {
  return {
    ...preferences,
    channels: { ...preferences.channels, [channel]: isOn },
  };
}
