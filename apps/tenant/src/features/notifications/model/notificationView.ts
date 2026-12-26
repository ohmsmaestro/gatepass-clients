import type { Schema } from "@gatepass/api-client";
import {
  formatDayAndMonth,
  formatTime,
  formatWeekday,
  lagosDayKey,
} from "@gatepass/core";
import type { IconName } from "@gatepass/mobile-ui";
import type { StatusTone } from "@gatepass/tokens";
import { copy } from "../../../copy/en";
import {
  NOTIFICATIONS_LINK,
  pushLink,
  readPushData,
} from "../push/pushRouter";

/** 29 · Notifications: tabs, groups and what a card shows and opens, as pure rules. */
export type Notification = Schema<"TenantNotification">;
export type NotificationCategory = Notification["category"];

export type InboxTab = "ALL" | "GATE" | "MONEY";

export const INBOX_TABS: readonly InboxTab[] = ["ALL", "GATE", "MONEY"];

export function categoryForTab(tab: InboxTab): NotificationCategory | undefined {
  return tab === "ALL" ? undefined : tab;
}

export interface NotificationGroup {
  key: "today" | "earlier";
  label: string;
  notifications: Notification[];
}

/** "TODAY" and "EARLIER", in the order the platform sent them (newest first). */
export function groupNotifications(
  notifications: readonly Notification[],
  now: Date,
): NotificationGroup[] {
  const todayKey = lagosDayKey(now);
  const today: Notification[] = [];
  const earlier: Notification[] = [];
  for (const notification of notifications) {
    (lagosDayKey(notification.createdAt) === todayKey ? today : earlier).push(
      notification,
    );
  }
  const groups: NotificationGroup[] = [];
  if (today.length > 0) {
    groups.push({
      key: "today",
      label: copy.notifications.inbox.today,
      notifications: today,
    });
  }
  if (earlier.length > 0) {
    groups.push({
      key: "earlier",
      label: copy.notifications.inbox.earlier,
      notifications: earlier,
    });
  }
  return groups;
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** The time of a card: "2:14 pm" today, "Tue" within the week, else "14 Dec". */
export function notificationTimeLabel(
  notification: Notification,
  now: Date,
): string {
  const createdAt = notification.createdAt;
  if (lagosDayKey(createdAt) === lagosDayKey(now)) {
    return formatTime(createdAt);
  }
  const ageMilliseconds = now.getTime() - Date.parse(createdAt);
  return ageMilliseconds < 7 * MILLISECONDS_PER_DAY
    ? formatWeekday(createdAt)
    : formatDayAndMonth(createdAt);
}

/** The icon tile of a card: the glyph and the tint behind it. */
export interface NotificationIcon {
  name: IconName;
  tone: StatusTone;
}

const TYPE_ICONS: Record<string, NotificationIcon> = {
  WALKIN_REQUEST: { name: "gate", tone: "check" },
  WALKIN_CALL: { name: "gate", tone: "check" },
  WALKIN_HOUSEHOLD: { name: "gate", tone: "check" },
  WALKIN_RECAP: { name: "gate", tone: "allow" },
  WALKIN_EXPIRED: { name: "gate", tone: "neutral" },
  VISITOR_ARRIVED: { name: "person", tone: "allow" },
  VISITOR_LEFT: { name: "person", tone: "neutral" },
  STAFF_CHECKIN: { name: "people", tone: "allow" },
  OVERSTAY: { name: "clock", tone: "check" },
  PASS_HOST_REQUEST: { name: "ticket", tone: "check" },
  PASS_ALLOW_EARLY: { name: "ticket", tone: "check" },
  PASS_EXTEND_REQUEST: { name: "ticket", tone: "check" },
  RENT_REMINDER: { name: "home", tone: "check" },
  RENT_LATE_REMINDER: { name: "home", tone: "deny" },
  LEVY_BILLED: { name: "document", tone: "check" },
  LEVY_REMINDER: { name: "document", tone: "check" },
  PAYMENT_RECEIVED: { name: "receipt", tone: "allow" },
  LEVY_PAID: { name: "receipt", tone: "allow" },
  PAYMENT_FAILED: { name: "warning", tone: "deny" },
  PAYMENT_MISMATCH: { name: "warning", tone: "check" },
  PAYMENT_REVERSED: { name: "receipt", tone: "deny" },
  PAYMENT_REFUNDED: { name: "receipt", tone: "neutral" },
  OFFAPP_PAYMENT_RECORDED: { name: "cash", tone: "check" },
  TERMS_PROPOSED: { name: "document", tone: "check" },
  TERMS_COUNTERED: { name: "document", tone: "check" },
  TERMS_ACCEPTED: { name: "document", tone: "allow" },
  TERMS_REPLY_REMINDER: { name: "clock", tone: "check" },
  PAYOUT_ACCOUNT_CHANGED: { name: "bank", tone: "neutral" },
  DISPUTE_RESOLVED: { name: "shieldCheck", tone: "allow" },
  DISPUTE_ESCALATED: { name: "shieldCheck", tone: "check" },
  POWER_TOKEN: { name: "bolt", tone: "allow" },
  POWER_REFUNDED: { name: "bolt", tone: "neutral" },
  LOW_POWER: { name: "bolt", tone: "check" },
  ANNOUNCEMENT: { name: "info", tone: "neutral" },
  ACCESS_PAUSED: { name: "lock", tone: "deny" },
  ACCESS_RESUMED: { name: "lock", tone: "allow" },
  TENANCY_END_NOTICE: { name: "home", tone: "deny" },
  NEW_DEVICE_SIGNIN: { name: "shieldCheck", tone: "check" },
  PHONE_CHANGED: { name: "shieldCheck", tone: "check" },
  SUPPORT_REPLY: { name: "chat", tone: "neutral" },
};

const CATEGORY_ICONS: Record<NotificationCategory, NotificationIcon> = {
  GATE: { name: "gate", tone: "allow" },
  MONEY: { name: "cash", tone: "allow" },
  SECURITY: { name: "shieldCheck", tone: "check" },
  PEOPLE: { name: "people", tone: "neutral" },
  SYSTEM: { name: "bell", tone: "neutral" },
};

export function notificationIcon(notification: Notification): NotificationIcon {
  return (
    TYPE_ICONS[notification.type] ?? CATEGORY_ICONS[notification.category]
  );
}

/**
 * The pill under the body. The contract carries no label, so it follows
 * the type: "Pay rent" on rent reminders, "Review" on proposed terms and
 * on a cash payment to confirm.
 */
export function notificationCallToAction(
  notification: Notification,
): string | undefined {
  switch (notification.type) {
    case "RENT_REMINDER":
    case "RENT_LATE_REMINDER":
      return copy.notifications.inbox.payRent;
    case "TERMS_PROPOSED":
    case "TERMS_COUNTERED":
    case "TERMS_REPLY_REMINDER":
    case "OFFAPP_PAYMENT_RECORDED":
      return copy.notifications.inbox.review;
    default:
      return undefined;
  }
}

/** Estate announcements open in place: the card shows its whole body. */
export function isExpandedInPlace(notification: Notification): boolean {
  return notification.type === "ANNOUNCEMENT";
}

/**
 * The in-app link a card opens: `data.deepLink` when the platform sent
 * one, else the link its type implies (the same table the push taps use).
 * `null` when the card has nowhere to go but this screen.
 */
export function notificationLink(notification: Notification): string | null {
  if (isExpandedInPlace(notification)) {
    return null;
  }
  const pushData = readPushData({
    ...notification.data,
    type: notification.type,
  });
  if (pushData === null) {
    return null;
  }
  const link = pushLink(pushData);
  return link === NOTIFICATIONS_LINK ? null : link;
}

/** The home a notification is about, for a user of more than one. */
export function notificationTenancyId(
  notification: Notification,
): string | undefined {
  const tenancyId = notification.data.tenancyId;
  return typeof tenancyId === "string" ? tenancyId : undefined;
}
