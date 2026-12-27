import type { Schema } from "@gatepass/api-client";
import {
  firstNameOf,
  formatDate,
  formatDayAndDate,
  formatDayDateAndTime,
  formatGateCode,
  formatMinutesOfDay,
  formatTime,
  formatTimeRange,
  formatWeekday,
  lagosDayKey,
} from "@gatepass/core";
import type { AvatarTone } from "@gatepass/mobile-ui";
import type { StatusTone } from "@gatepass/tokens";
import { copy } from "../../../copy/en";

export type Pass = Schema<"TenantPass">;
export type PassDetail = Schema<"TenantPassDetail">;
export type PassType = Pass["type"];
export type PassDisplayStatus = Pass["displayStatus"];

/** A status chip: the words and the colour pair that goes with them. */
export interface PassStatusChip {
  label: string;
  tone: StatusTone | "lime";
}

const AVATAR_TONES: Record<PassType, AvatarTone> = {
  GUEST: "tint",
  DELIVERY: "amber",
  STAFF: "purple",
  EVENT: "pink",
};

const WEEKDAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const ENDED_STATUSES: ReadonlySet<Pass["status"]> = new Set([
  "USED",
  "EXPIRED",
  "REVOKED",
  "ENDED",
]);

/** The pastel pair of a visitor type: guest green, delivery amber, staff purple, event pink. */
export function avatarToneForPassType(passType: PassType): AvatarTone {
  return AVATAR_TONES[passType];
}

/** Whether the pass can still let someone in: not used, expired, revoked or ended. */
export function isPassOpen(pass: Pick<Pass, "status">): boolean {
  return !ENDED_STATUSES.has(pass.status);
}

/**
 * The name a pass is listed under: the guest or staff name, the event
 * name, else the delivery company, else "Delivery".
 */
export function passDisplayName(pass: Pass): string {
  if (pass.type === "EVENT" && pass.event?.name) {
    return pass.event.name;
  }
  const guestName = pass.guestName?.trim();
  if (guestName) {
    return guestName;
  }
  const company = pass.company?.trim();
  if (company) {
    return company;
  }
  return pass.type === "DELIVERY"
    ? copy.passes.unnamedDelivery
    : copy.passes.unnamedGuest;
}

/** The first name used in "Send to Kemi" and "Message Kemi"; empty when the pass has no person's name. */
export function passGuestFirstName(pass: Pass): string {
  const guestName = pass.guestName?.trim();
  return guestName ? firstNameOf(guestName) : "";
}

/** "482 913", or `undefined` once the code is retired (past passes). */
export function passGateCode(pass: Pick<Pass, "gateCode">): string | undefined {
  return pass.gateCode ? formatGateCode(pass.gateCode) : undefined;
}

/** `2:00 – 6:00 pm` drawn short for list rows: `2 – 6 pm`. */
function compactTimes(timeText: string): string {
  return timeText.replaceAll(":00", "");
}

/** `08:00` (contract `LocalTime`) → `8 am`. */
function compactLocalTime(localTime: string): string {
  const [hourText, minuteText] = localTime.split(":");
  const minutesOfDay = Number(hourText) * 60 + Number(minuteText ?? 0);
  return Number.isFinite(minutesOfDay)
    ? compactTimes(formatMinutesOfDay(minutesOfDay))
    : localTime;
}

/** `[2, 5]` → `Tue & Fri`; `[1, 2, 3, 4, 5]` → `Mon – Fri`; otherwise a comma list. */
export function formatWeekdaySet(daysOfWeek: readonly number[]): string {
  const sortedDays = [...new Set(daysOfWeek)]
    .filter((dayOfWeek) => dayOfWeek >= 1 && dayOfWeek <= 7)
    .sort((firstDay, secondDay) => firstDay - secondDay);
  const dayNames = sortedDays.map(
    (dayOfWeek) => WEEKDAY_NAMES[dayOfWeek - 1] ?? "",
  );
  const firstDay = sortedDays[0];
  const lastDay = sortedDays[sortedDays.length - 1];
  if (firstDay === undefined || lastDay === undefined) {
    return "";
  }
  const isUnbrokenRun = lastDay - firstDay + 1 === sortedDays.length;
  if (sortedDays.length >= 3 && isUnbrokenRun) {
    return `${dayNames[0]} – ${dayNames[dayNames.length - 1]}`;
  }
  return sortedDays.length === 2 ? dayNames.join(" & ") : dayNames.join(", ");
}

/**
 * The chip of a list row (SYSTEM_DESIGN section 5): Inside / On site,
 * Expected, Recurring, the weekday of an upcoming pass, Used, Revoked…
 */
export function passStatusChip(pass: Pass): PassStatusChip {
  switch (pass.displayStatus) {
    case "INSIDE":
      return {
        label:
          pass.type === "STAFF" || pass.type === "DELIVERY"
            ? copy.passes.status.onSite
            : copy.passes.status.inside,
        tone: "allow",
      };
    case "EXPECTED":
      return { label: copy.passes.status.expected, tone: "neutral" };
    case "RECURRING":
      return { label: copy.passes.status.recurring, tone: "neutral" };
    case "SCHEDULED":
      return { label: formatWeekday(pass.validFrom), tone: "neutral" };
    case "ACTIVE":
      return { label: copy.passes.status.active, tone: "allow" };
    case "PAUSED":
      return { label: copy.passes.status.paused, tone: "check" };
    case "USED":
      return { label: copy.passes.status.used, tone: "neutral" };
    case "EXPIRED":
      return { label: copy.passes.status.expired, tone: "neutral" };
    case "REVOKED":
      return { label: copy.passes.status.revoked, tone: "deny" };
    case "ENDED":
      return { label: copy.passes.status.ended, tone: "neutral" };
  }
}

/**
 * An open pass of a home whose estate has paused gate access (TEN-219):
 * the row reads "Paused by estate" until access is back.
 */
export function isPausedByEstate(
  pass: Pick<Pass, "status" | "suspended">,
): boolean {
  return (
    pass.suspended === true &&
    (pass.status === "SCHEDULED" ||
      pass.status === "ACTIVE" ||
      pass.status === "PAUSED")
  );
}

/**
 * The chip on the dark cards of 20 and 22: "Active" while the pass is
 * live and unused, "Checked in" (lime) once the guest is inside.
 */
export function passCardStatusChip(pass: Pass): PassStatusChip {
  if (pass.displayStatus === "INSIDE") {
    return { label: copy.passes.status.checkedIn, tone: "lime" };
  }
  if (
    pass.displayStatus === "EXPECTED" ||
    pass.displayStatus === "SCHEDULED" ||
    pass.displayStatus === "RECURRING"
  ) {
    return { label: copy.passes.status.active, tone: "allow" };
  }
  return passStatusChip(pass);
}

/**
 * The validity of a pass in words: `2:00 – 6:00 pm` on one day, otherwise
 * both ends with their day.
 */
export function passValidityRange(
  pass: Pick<Pass, "validFrom" | "validUntil">,
): string {
  return lagosDayKey(pass.validFrom) === lagosDayKey(pass.validUntil)
    ? formatTimeRange(pass.validFrom, pass.validUntil)
    : `${formatDayDateAndTime(pass.validFrom)} – ${formatDayDateAndTime(pass.validUntil)}`;
}

/** Whether the whole window falls on today in Lagos. */
export function isPassForToday(
  pass: Pick<Pass, "validFrom" | "validUntil">,
  now: Date,
): boolean {
  const todayKey = lagosDayKey(now);
  return (
    lagosDayKey(pass.validFrom) === todayKey &&
    lagosDayKey(pass.validUntil) === todayKey
  );
}

/** "Valid today" / "Valid Sat 20 Dec" / "Valid", the label above the window on 22. */
export function passValidityLabel(
  pass: Pick<Pass, "validFrom" | "validUntil">,
  now: Date,
): string {
  if (isPassForToday(pass, now)) {
    return copy.passes.detail.validToday;
  }
  return lagosDayKey(pass.validFrom) === lagosDayKey(pass.validUntil)
    ? copy.passes.detail.validOn(formatDayAndDate(pass.validFrom))
    : copy.passes.detail.valid;
}

/** The validity as the share message says it: "today 2:00 – 6:00 pm" or "Sat 20 Dec, 2:00 – 6:00 pm". */
export function passValidityForMessage(
  pass: Pick<Pass, "type" | "schedule" | "validFrom" | "validUntil">,
  now: Date,
): string {
  if (passStaffScheduleText(pass) !== undefined) {
    return passCardValidity(pass);
  }
  if (isPassForToday(pass, now)) {
    return copy.passes.share.validityToday(passValidityRange(pass));
  }
  return lagosDayKey(pass.validFrom) === lagosDayKey(pass.validUntil)
    ? `${formatDayAndDate(pass.validFrom)}, ${passValidityRange(pass)}`
    : passValidityRange(pass);
}

/**
 * The days and hours of a staff pass: "Tue & Fri, 8 am – 2 pm".
 * `undefined` for any other pass, and for a staff pass with no schedule.
 */
export function passStaffScheduleText(
  pass: Pick<Pass, "type" | "schedule">,
): string | undefined {
  if (pass.type !== "STAFF" || !pass.schedule) {
    return undefined;
  }
  const days = formatWeekdaySet(pass.schedule.daysOfWeek);
  const hours = `${compactLocalTime(pass.schedule.arriveFrom)} – ${compactLocalTime(pass.schedule.leaveBy)}`;
  return days ? `${days}, ${hours}` : hours;
}

/**
 * What the "Valid" cell of the pass card says: the days and hours of a
 * staff pass (its window alone, first day to last, tells the staff member
 * nothing about when they may come in), the window of any other pass.
 */
export function passCardValidity(
  pass: Pick<Pass, "type" | "schedule" | "validFrom" | "validUntil">,
): string {
  const scheduleText = passStaffScheduleText(pass);
  if (scheduleText === undefined) {
    return passValidityRange(pass);
  }
  return copy.passes.share.staffValidity(
    scheduleText,
    formatDate(pass.validUntil),
  );
}

function passWhenForList(pass: Pass, now: Date): string {
  const scheduleText = passStaffScheduleText(pass);
  if (scheduleText !== undefined) {
    return scheduleText;
  }
  if (!isPassOpen(pass)) {
    return formatDayAndDate(pass.validFrom);
  }
  if (pass.type === "DELIVERY" && isPassForToday(pass, now)) {
    return copy.passes.list.meta.until(formatTime(pass.validUntil));
  }
  const timeRange = compactTimes(passValidityRange(pass));
  if (isPassForToday(pass, now)) {
    return copy.passes.list.meta.today(timeRange);
  }
  return lagosDayKey(pass.validFrom) === lagosDayKey(pass.validUntil)
    ? `${formatDayAndDate(pass.validFrom)}, ${timeRange}`
    : timeRange;
}

/**
 * The grey line of a list row: "Guest · today 2 – 6 pm",
 * "Staff · Tue & Fri, 8 am – 2 pm", "Event · Sat 20 Dec, 4 – 11 pm · 25 max".
 */
export function passMetaLine(pass: Pass, now: Date): string {
  const metaParts = [copy.passes.type[pass.type], passWhenForList(pass, now)];
  if (pass.type === "EVENT" && pass.event && isPassOpen(pass)) {
    metaParts.push(copy.passes.list.meta.eventLimit(pass.event.guestLimit));
  }
  return metaParts.filter(Boolean).join(" · ");
}

/** "Single entry" / "Recurring" / "One shared code" for a pass type and rule. */
export function entriesLabel(
  passType: PassType,
  entryRule: Pass["entryRule"],
): string {
  if (passType === "STAFF") {
    return copy.passes.entries.recurring;
  }
  if (passType === "EVENT") {
    return copy.passes.entries.sharedCode;
  }
  return entryRule === "MULTIPLE"
    ? copy.passes.entries.multiple
    : copy.passes.entries.single;
}

/** "Guest · 1 person · single entry", the sub-line of the dark card on 22. */
export function passSummaryLine(pass: Pass): string {
  return copy.passes.detail.summary(
    copy.passes.type[pass.type],
    pass.partySize,
    entriesLabel(pass.type, pass.entryRule).toLowerCase(),
  );
}

/** "1 of 1" entries left on a single-entry pass; "Any" otherwise. */
export function passEntriesLeft(pass: Pass): string {
  if (pass.entryRule !== "SINGLE") {
    return copy.passes.share.entriesUnlimited;
  }
  return copy.passes.share.entriesOf(Math.max(0, 1 - pass.entriesUsed), 1);
}

/**
 * Where a list row leads (TEN-144): staff → the staff pass, event → event
 * arrivals, a past pass with a visit → the visit log, anything else → the
 * pass detail (read-only once the pass is over).
 */
export function passRowTarget(
  pass: Pass,
): "PassDetail" | "StaffPass" | "EventLive" | "VisitLog" {
  if (pass.type === "STAFF") {
    return "StaffPass";
  }
  if (pass.type === "EVENT") {
    return "EventLive";
  }
  if (!isPassOpen(pass) && pass.visited) {
    return "VisitLog";
  }
  return "PassDetail";
}
