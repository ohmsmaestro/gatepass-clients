import type { Schema } from "@gatepass/api-client";
import {
  formatDayAndMonth,
  formatMonthAndYear,
  todayDayKey,
} from "@gatepass/core";
import {
  isReminderIntervalOn,
  reminderHeroFigures,
} from "../../../shared/api/adapters";
import { copy } from "../../../shared/copy/en";

export type ReminderChannel = Schema<"LandlordReminderChannel">;
export type ReminderTone = Schema<"LandlordReminderTone">;
type ReminderSettings = Schema<"LandlordReminderSettingsResponse">;

/** The fixed "days before" presets, in the artboard's order. */
export const DAYS_BEFORE_PRESETS = [30, 14, 7, 1] as const;
export type DaysBeforePreset = (typeof DAYS_BEFORE_PRESETS)[number];

/** The channels, in the artboard's order. */
export const REMINDER_CHANNELS: readonly ReminderChannel[] = [
  "WHATSAPP",
  "SMS",
  "APP",
  "EMAIL",
];

/** "Remind every 3 days until paid": the interval the switch turns on. */
export const DEFAULT_LATE_EVERY_DAYS = 3;
/** "Tell me after 14 days overdue": the delay the switch turns on. */
export const DEFAULT_LANDLORD_SUMMARY_AFTER_DAYS = 14;

/** 126 · Automatic reminders as its switches and the tone control. */
export interface ReminderSchedule {
  daysBefore: Record<DaysBeforePreset, boolean>;
  onDueDate: boolean;
  lateReminders: boolean;
  landlordSummary: boolean;
  channels: Record<ReminderChannel, boolean>;
  tone: ReminderTone;
}

/**
 * The designed defaults: every "before due" switch on, both late switches
 * on, WhatsApp, SMS and app on, email off, tone Friendly.
 */
export const DEFAULT_REMINDER_SCHEDULE: ReminderSchedule = {
  daysBefore: { 30: true, 14: true, 7: true, 1: true },
  onDueDate: true,
  lateReminders: true,
  landlordSummary: true,
  channels: { WHATSAPP: true, SMS: true, APP: true, EMAIL: false },
  tone: "FRIENDLY",
};

/** The switches for saved settings; the designed defaults when none are saved. */
export function reminderScheduleFromSettings(
  settings: ReminderSettings | null,
): ReminderSchedule {
  if (settings === null) {
    return DEFAULT_REMINDER_SCHEDULE;
  }
  return {
    daysBefore: {
      30: settings.daysBefore.includes(30),
      14: settings.daysBefore.includes(14),
      7: settings.daysBefore.includes(7),
      1: settings.daysBefore.includes(1),
    },
    onDueDate: settings.onDueDate,
    lateReminders: isReminderIntervalOn(settings.lateEveryDays),
    landlordSummary: isReminderIntervalOn(settings.landlordSummaryAfterDays),
    channels: {
      WHATSAPP: settings.channels.includes("WHATSAPP"),
      SMS: settings.channels.includes("SMS"),
      APP: settings.channels.includes("APP"),
      EMAIL: settings.channels.includes("EMAIL"),
    },
    tone: settings.tone,
  };
}

/** The interval the "Remind every N days" switch stands for. */
export function lateEveryDaysOf(settings: ReminderSettings | null): number {
  return settings?.lateEveryDays ?? DEFAULT_LATE_EVERY_DAYS;
}

/** The delay the "Tell me after N days overdue" switch stands for. */
export function landlordSummaryAfterDaysOf(
  settings: ReminderSettings | null,
): number {
  return (
    settings?.landlordSummaryAfterDays ?? DEFAULT_LANDLORD_SUMMARY_AFTER_DAYS
  );
}

/**
 * `PUT /landlord/reminder-settings` for the switches (SYSTEM_DESIGN 4.11):
 * `null` switches a late reminder off. The saved interval and delay are
 * kept when the platform uses others than 3 and 14.
 */
export function reminderSettingsRequest(
  schedule: ReminderSchedule,
  savedSettings: ReminderSettings | null,
): Schema<"LandlordReminderSettings"> {
  return {
    ...(savedSettings?.propertyId === undefined
      ? {}
      : { propertyId: savedSettings.propertyId }),
    daysBefore: DAYS_BEFORE_PRESETS.filter(
      (dayCount) => schedule.daysBefore[dayCount],
    ),
    onDueDate: schedule.onDueDate,
    lateEveryDays: schedule.lateReminders
      ? lateEveryDaysOf(savedSettings)
      : null,
    landlordSummaryAfterDays: schedule.landlordSummary
      ? landlordSummaryAfterDaysOf(savedSettings)
      : null,
    channels: selectedChannels(schedule),
    tone: schedule.tone,
  };
}

/** The channels switched on, in the artboard's order. */
export function selectedChannels(
  schedule: ReminderSchedule,
): ReminderChannel[] {
  return REMINDER_CHANNELS.filter((channel) => schedule.channels[channel]);
}

/** Whether two sets of switches are the same (the unsaved-changes check). */
export function isSameReminderSchedule(
  firstSchedule: ReminderSchedule,
  secondSchedule: ReminderSchedule,
): boolean {
  return (
    DAYS_BEFORE_PRESETS.every(
      (dayCount) =>
        firstSchedule.daysBefore[dayCount] ===
        secondSchedule.daysBefore[dayCount],
    ) &&
    REMINDER_CHANNELS.every(
      (channel) =>
        firstSchedule.channels[channel] === secondSchedule.channels[channel],
    ) &&
    firstSchedule.onDueDate === secondSchedule.onDueDate &&
    firstSchedule.lateReminders === secondSchedule.lateReminders &&
    firstSchedule.landlordSummary === secondSchedule.landlordSummary &&
    firstSchedule.tone === secondSchedule.tone
  );
}

/** The hero of 126: its heading and the three tiles. */
export interface ReminderHero {
  heading: string;
  tiles: readonly { label: string; value: string }[];
}

/**
 * The hero for the saved statistics. A value the platform does not send
 * reads "–" (SYSTEM_DESIGN gap G-11); the tenant count falls back to the
 * occupied units of the dashboard, then to a heading without a number.
 */
export function reminderHero(
  stats: ReminderSettings["stats"] | null,
  occupiedUnitCount: number | null,
  now: Date = new Date(),
): ReminderHero {
  const { tenantCount, nextSendOn } = reminderHeroFigures(
    stats,
    occupiedUnitCount,
  );
  const [monthName = ""] = formatMonthAndYear(now).split(" ");
  return {
    heading:
      tenantCount === null || tenantCount <= 0
        ? copy.s126.automaticForAllTenants
        : copy.s126.automaticForAll(tenantCount),
    tiles: [
      {
        label: copy.s126.sentIn(monthName),
        value: stats ? String(stats.sentThisMonth) : copy.s126.noValue,
      },
      {
        label: copy.s126.paidAfter,
        value: stats
          ? copy.s126.percent(Math.round(stats.paidAfterPct))
          : copy.s126.noValue,
      },
      {
        label: copy.s126.next,
        value:
          nextSendOn === undefined
            ? copy.s126.noValue
            : nextSendOn <= todayDayKey(now)
              ? copy.s126.today
              : formatDayAndMonth(nextSendOn),
      },
    ],
  };
}

const TEMPLATE_PLACEHOLDER = /\{(\w+)\}/g;

/**
 * The preview bubble for a tone: the platform's template when it sends
 * one, otherwise the artboard's message. Placeholders such as
 * `{firstName}` read as "[first name]".
 */
export function reminderPreview(
  templates: ReminderSettings["templates"] | null,
  tone: ReminderTone,
): string {
  const savedTemplate = templates?.[tone]?.trim();
  const template = savedTemplate
    ? savedTemplate
    : copy.s126.fallbackTemplate[tone];
  return template.replace(
    TEMPLATE_PLACEHOLDER,
    (_placeholder, placeholderName: string) =>
      copy.s126.placeholder[placeholderName] ??
      copy.s126.unknownPlaceholder(placeholderName),
  );
}

/** "30, 14, 7, 1 days and on the day" on 127, from what was saved. */
export function savedBeforeDueSummary(
  daysBefore: readonly number[],
  isOnDueDate: boolean,
): string {
  const dayCounts = [...daysBefore].sort(
    (firstDayCount, secondDayCount) => secondDayCount - firstDayCount,
  );
  if (dayCounts.length === 0) {
    return isOnDueDate
      ? copy.s127.beforeDueOnTheDayOnly
      : copy.s127.beforeDueNone;
  }
  return copy.s127.beforeDueDays(dayCounts, isOnDueDate);
}

/** "WhatsApp, SMS, app" on 127, in the artboard's order. */
export function savedChannelsSummary(
  channels: readonly ReminderChannel[],
): string {
  return REMINDER_CHANNELS.filter((channel) => channels.includes(channel))
    .map((channel) => copy.s127.channel[channel])
    .join(copy.s127.channelSeparator);
}
