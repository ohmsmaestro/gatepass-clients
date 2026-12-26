import type { Schema } from "@gatepass/api-client";
import { formatDayAndMonth, formatTime, lagosDayKey } from "@gatepass/core";
import type { AvatarTone } from "@gatepass/mobile-ui";
import type { StatusTone } from "@gatepass/tokens";
import { copy } from "../../../shared/copy/en";

type ReminderLogEntry = Schema<"LandlordReminderLogEntry">;

/** One row of "Recently sent for you". */
export interface ReminderLogRow {
  key: string;
  /** "Tunde Bakare · Flat 3". */
  title: string;
  /** The tenant's name without the unit, for the avatar. */
  tenantName: string;
  avatarTone: AvatarTone;
  /** "Overdue day 12 · WhatsApp · today 9:00 am". */
  detail: string;
  statusLabel: string;
  statusTone: StatusTone;
}

const STATUS_TONES: Record<ReminderLogEntry["status"], StatusTone> = {
  QUEUED: "neutral",
  SENT: "neutral",
  DELIVERED: "neutral",
  READ: "allow",
  FAILED: "deny",
};

const DAYS_BEFORE_TRIGGER = /^D-(\d+)$/;
const LATE_TRIGGER = /^LATE\+(\d+)$/;
const WEEKLY_TRIGGER = /^WEEKLY\+\d+$/;

/**
 * `ReminderLog.trigger` in words (SYSTEM_DESIGN section 5.1): `D-30`
 * "Rent in 30 days", `DUE` "Rent due today", `LATE+12` "Overdue day 12",
 * `MANUAL` "Sent by you".
 */
export function reminderTriggerLabel(trigger: string): string {
  const daysBefore = DAYS_BEFORE_TRIGGER.exec(trigger);
  if (daysBefore?.[1] !== undefined) {
    return copy.s126.trigger.rentInDays(Number(daysBefore[1]));
  }
  const daysLate = LATE_TRIGGER.exec(trigger);
  if (daysLate?.[1] !== undefined) {
    return copy.s126.trigger.overdueDay(Number(daysLate[1]));
  }
  if (trigger === "DUE") {
    return copy.s126.trigger.dueToday;
  }
  if (trigger === "MANUAL") {
    return copy.s126.trigger.manual;
  }
  if (WEEKLY_TRIGGER.test(trigger)) {
    return copy.s126.trigger.weekly;
  }
  return copy.s126.trigger.other;
}

/** The avatar tint of the artboard: pink when overdue, green before the due date, amber otherwise. */
function avatarToneOf(trigger: string): AvatarTone {
  if (LATE_TRIGGER.test(trigger)) {
    return "pink";
  }
  if (DAYS_BEFORE_TRIGGER.test(trigger) || trigger === "DUE") {
    return "tint";
  }
  return "amber";
}

/** "today 9:00 am" on the day itself, otherwise "9 Dec". */
function sentTimeLabel(sentAt: string, now: Date): string {
  return lagosDayKey(sentAt) === lagosDayKey(now)
    ? copy.s126.sentToday(formatTime(sentAt))
    : formatDayAndMonth(sentAt);
}

/** The rows of "Recently sent for you", in the order the platform sends them (newest first). */
export function reminderLogRows(
  entries: readonly ReminderLogEntry[],
  now: Date = new Date(),
): ReminderLogRow[] {
  return entries.map((entry, entryPosition) => ({
    key:
      entry.id ??
      `${entry.sentAt}-${entry.tenant}-${entry.channel}-${entryPosition}`,
    title: entry.tenant,
    tenantName: entry.tenant.split(" · ")[0] ?? entry.tenant,
    avatarTone: avatarToneOf(entry.trigger),
    detail: copy.s126.logDetail(
      reminderTriggerLabel(entry.trigger),
      copy.s126.logChannel[entry.channel],
      sentTimeLabel(entry.sentAt, now),
    ),
    statusLabel: copy.s126.logStatus[entry.status],
    statusTone: STATUS_TONES[entry.status],
  }));
}
