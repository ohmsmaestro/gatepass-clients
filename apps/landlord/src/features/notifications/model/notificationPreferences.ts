import type { Schema } from "@gatepass/api-client";

export type NotificationPreferences = Schema<"LandlordNotificationPreferences">;
type EventPreference = Schema<"LandlordNotificationEventPreference">;
type ChannelSwitches = Schema<"LandlordNotificationChannelSwitches">;

/** The "Send me" switches: a channel column of the matrix. */
export type PreferenceChannel = keyof NotificationPreferences["channels"];

export type PreferenceEventRowKey =
  | "rentReceived"
  | "payoutSent"
  | "disputes"
  | "rentLate"
  | "invites"
  | "terms"
  | "tenancyEnding"
  | "weeklySummary"
  | "reminderCopy";

export type PreferenceSectionKey = "money" | "tenants" | "reminders";

export interface PreferenceEventRow {
  key: PreferenceEventRowKey;
  section: PreferenceSectionKey;
  /** The catalogue codes the row switches together (SYSTEM_DESIGN 6.3). */
  eventTypes: readonly string[];
}

/** The event rows of 143, in the order drawn (SYSTEM_DESIGN section 6.3). */
export const PREFERENCE_EVENT_ROWS: readonly PreferenceEventRow[] = [
  { key: "rentReceived", section: "money", eventTypes: ["PAYMENT_RECEIVED"] },
  {
    key: "payoutSent",
    section: "money",
    eventTypes: ["PAYOUT_SENT", "PAYOUT_FAILED"],
  },
  {
    key: "disputes",
    section: "money",
    eventTypes: ["DISPUTE_OPENED", "DISPUTE_RESOLVED", "DISPUTE_ESCALATED"],
  },
  { key: "rentLate", section: "money", eventTypes: ["RENT_LATE_SUMMARY"] },
  {
    key: "invites",
    section: "tenants",
    eventTypes: ["INVITE_ACCEPTED", "INVITE_EXPIRED"],
  },
  {
    key: "terms",
    section: "tenants",
    eventTypes: ["TERMS_ACCEPTED", "TERMS_COUNTERED"],
  },
  { key: "tenancyEnding", section: "tenants", eventTypes: ["TENANCY_ENDING"] },
  {
    key: "weeklySummary",
    section: "reminders",
    eventTypes: ["REMINDER_WEEKLY_SUMMARY"],
  },
  { key: "reminderCopy", section: "reminders", eventTypes: ["REMINDER_COPY"] },
];

export const PREFERENCE_SECTIONS: readonly PreferenceSectionKey[] = [
  "money",
  "tenants",
  "reminders",
];

export const PREFERENCE_CHANNELS: readonly PreferenceChannel[] = [
  "whatsapp",
  "sms",
  "email",
];

function isEventOn(eventPreference: EventPreference): boolean {
  const { push, sms, whatsapp, email } = eventPreference.channels;
  return push || sms || whatsapp || email;
}

export interface PreferenceEventRowState {
  /** On while any of the row's events is sent on any channel. */
  isOn: boolean;
  /** The platform keeps one of the row's events on: a lock, no switch. */
  isLocked: boolean;
}

export function preferenceEventRowState(
  preferences: NotificationPreferences,
  row: PreferenceEventRow,
): PreferenceEventRowState {
  const rowEvents = preferences.events.filter((eventPreference) =>
    row.eventTypes.includes(eventPreference.eventType),
  );
  return {
    isOn: rowEvents.some(isEventOn),
    isLocked: rowEvents.some((eventPreference) => eventPreference.locked),
  };
}

/**
 * The channels of an event that is switched on: push always (no push
 * switch is designed), the others as the "Send me" switches stand.
 */
function channelsOfEnabledEvent(
  globalChannels: NotificationPreferences["channels"],
): ChannelSwitches {
  return {
    push: true,
    whatsapp: globalChannels.whatsapp,
    sms: globalChannels.sms,
    email: globalChannels.email,
  };
}

const ALL_CHANNELS_OFF: ChannelSwitches = {
  push: false,
  whatsapp: false,
  sms: false,
  email: false,
};

/**
 * The matrix after an event row was switched: every code of the row
 * changes together, a locked event is left as the platform has it, and a
 * code the platform has not listed yet is added.
 */
export function withEventRowSwitched(
  preferences: NotificationPreferences,
  row: PreferenceEventRow,
  isOn: boolean,
): NotificationPreferences {
  const channels = isOn
    ? channelsOfEnabledEvent(preferences.channels)
    : ALL_CHANNELS_OFF;
  const listedEventTypes = new Set(
    preferences.events.map((eventPreference) => eventPreference.eventType),
  );
  const changedEvents = preferences.events.map((eventPreference) =>
    row.eventTypes.includes(eventPreference.eventType) &&
    !eventPreference.locked
      ? { ...eventPreference, channels }
      : eventPreference,
  );
  const addedEvents = row.eventTypes
    .filter((eventType) => !listedEventTypes.has(eventType))
    .map((eventType) => ({ eventType, channels }));
  return { ...preferences, events: [...changedEvents, ...addedEvents] };
}

/**
 * The matrix after a "Send me" switch: the global switch, and that channel
 * of every unlocked event that is switched on. An event that is off stays
 * off; the platform narrows SMS and email to the events they are for.
 */
export function withChannelSwitched(
  preferences: NotificationPreferences,
  channel: PreferenceChannel,
  isOn: boolean,
): NotificationPreferences {
  return {
    channels: { ...preferences.channels, [channel]: isOn },
    events: preferences.events.map((eventPreference) =>
      eventPreference.locked || !isEventOn(eventPreference)
        ? eventPreference
        : {
            ...eventPreference,
            channels: { ...eventPreference.channels, [channel]: isOn },
          },
    ),
  };
}
