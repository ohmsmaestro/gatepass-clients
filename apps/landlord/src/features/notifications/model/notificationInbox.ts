import type { Schema } from "@gatepass/api-client";
import {
  formatDate,
  formatDayAndMonth,
  formatTime,
  formatWeekday,
  lagosDayKey,
} from "@gatepass/core";
import type { IconName } from "@gatepass/mobile-ui";
import { copy } from "../../../shared/copy/en";

export type InboxNotification = Schema<"LandlordNotification">;
export type InboxPage = Schema<"LandlordNotificationListResponse">;

/** Colour of a card's icon tile. */
export type NotificationTone =
  "allow" | "check" | "deny" | "neutral" | "purple";

export interface NotificationAppearance {
  icon: IconName;
  tone: NotificationTone;
}

const DEFAULT_APPEARANCE: NotificationAppearance = {
  icon: "bell",
  tone: "neutral",
};

/**
 * Icon and tile colour by catalogue code, as 136 draws them: money in
 * green, disputes in amber, reminders in grey, invites and terms in purple.
 * Codes the artboard does not show follow the same families (proposed).
 */
const APPEARANCE_BY_TYPE: Readonly<Record<string, NotificationAppearance>> = {
  PAYMENT_RECEIVED: { icon: "cash", tone: "allow" },
  OFFAPP_PAYMENT_CONFIRMED: { icon: "check", tone: "allow" },
  PAYOUT_SENT: { icon: "bank", tone: "allow" },
  PAYOUT_FAILED: { icon: "warning", tone: "deny" },
  PAYOUT_REVERSED: { icon: "warning", tone: "deny" },
  PAYMENT_REVERSED_LANDLORD: { icon: "warning", tone: "deny" },
  PAYMENT_REFUNDED_LANDLORD: { icon: "cash", tone: "check" },
  PAYOUT_ACCOUNT_CHANGED: { icon: "bank", tone: "check" },
  DISPUTE_OPENED: { icon: "warning", tone: "check" },
  DISPUTE_ESCALATED: { icon: "warning", tone: "check" },
  DISPUTE_RESOLVED: { icon: "check", tone: "allow" },
  REMINDER_COPY: { icon: "bell", tone: "neutral" },
  REMINDER_WEEKLY_SUMMARY: { icon: "bell", tone: "neutral" },
  RENT_LATE_SUMMARY: { icon: "clock", tone: "check" },
  INVITE_ACCEPTED: { icon: "people", tone: "purple" },
  INVITE_EXPIRED: { icon: "people", tone: "neutral" },
  TERMS_ACCEPTED: { icon: "document", tone: "purple" },
  TERMS_COUNTERED: { icon: "document", tone: "purple" },
  TERMS_PROPOSED: { icon: "document", tone: "purple" },
  TERMS_REPLY_REMINDER: { icon: "clock", tone: "check" },
  TENANCY_ENDING: { icon: "calendar", tone: "check" },
  SUPPORT_REPLY: { icon: "chat", tone: "neutral" },
  NEW_DEVICE_SIGNIN: { icon: "shieldCheck", tone: "check" },
};

/** Codes outside the table fall back on the category, then on the bell. */
const APPEARANCE_BY_CATEGORY: Readonly<
  Record<InboxNotification["category"], NotificationAppearance>
> = {
  MONEY: { icon: "cash", tone: "allow" },
  PEOPLE: { icon: "people", tone: "purple" },
  SECURITY: { icon: "shieldCheck", tone: "check" },
  GATE: { icon: "gate", tone: "neutral" },
  SYSTEM: DEFAULT_APPEARANCE,
};

export function notificationAppearance(
  notification: Pick<InboxNotification, "type" | "category">,
): NotificationAppearance {
  return (
    APPEARANCE_BY_TYPE[notification.type] ??
    APPEARANCE_BY_CATEGORY[notification.category] ??
    DEFAULT_APPEARANCE
  );
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const DAYS_SHOWN_AS_WEEKDAY = 7;

/**
 * The time at the right of a card: "8:41 am" today, "Mon" within the last
 * week, "14 Dec" before that, and the full date for another year.
 */
export function notificationTimeLabel(
  createdAt: string,
  now: Date = new Date(),
): string {
  if (lagosDayKey(createdAt) === lagosDayKey(now)) {
    return formatTime(createdAt);
  }
  const ageMilliseconds = now.getTime() - new Date(createdAt).getTime();
  if (
    ageMilliseconds > 0 &&
    ageMilliseconds < DAYS_SHOWN_AS_WEEKDAY * MILLISECONDS_PER_DAY
  ) {
    return formatWeekday(createdAt);
  }
  const yearOf = (dayKey: string) => dayKey.slice(0, 4);
  return yearOf(lagosDayKey(createdAt)) === yearOf(lagosDayKey(now))
    ? formatDayAndMonth(createdAt)
    : formatDate(createdAt);
}

/** One row of the inbox list: a group heading or a notification card. */
export type InboxListItem =
  | { kind: "heading"; key: string; title: string }
  | {
      kind: "notification";
      key: string;
      notification: InboxNotification;
      appearance: NotificationAppearance;
      timeLabel: string;
    };

/**
 * Every loaded notification once, newest first as the platform sends them
 * (a page that shifted between requests can repeat a row).
 */
export function flattenInboxPages(
  pages: readonly InboxPage[],
): InboxNotification[] {
  const seenIds = new Set<string>();
  const notifications: InboxNotification[] = [];
  for (const page of pages) {
    for (const notification of page.items) {
      if (!seenIds.has(notification.id)) {
        seenIds.add(notification.id);
        notifications.push(notification);
      }
    }
  }
  return notifications;
}

/**
 * The rows of 136: "Today" over the notifications of the Lagos day, then
 * "Earlier" over the rest. A group without notifications has no heading.
 */
export function inboxListItems(
  notifications: readonly InboxNotification[],
  now: Date = new Date(),
): InboxListItem[] {
  const todayKey = lagosDayKey(now);
  const todayItems: InboxListItem[] = [];
  const earlierItems: InboxListItem[] = [];
  for (const notification of notifications) {
    const isToday = lagosDayKey(notification.createdAt) === todayKey;
    (isToday ? todayItems : earlierItems).push({
      kind: "notification",
      key: notification.id,
      notification,
      appearance: notificationAppearance(notification),
      timeLabel: notificationTimeLabel(notification.createdAt, now),
    });
  }
  const listItems: InboxListItem[] = [];
  if (todayItems.length > 0) {
    listItems.push(
      { kind: "heading", key: "heading-today", title: copy.s136.today },
      ...todayItems,
    );
  }
  if (earlierItems.length > 0) {
    listItems.push(
      { kind: "heading", key: "heading-earlier", title: copy.s136.earlier },
      ...earlierItems,
    );
  }
  return listItems;
}

/** The ids of the loaded notifications that have not been read. */
export function unreadNotificationIds(
  notifications: readonly InboxNotification[],
): string[] {
  return notifications
    .filter((notification) => notification.readAt === null)
    .map((notification) => notification.id);
}
