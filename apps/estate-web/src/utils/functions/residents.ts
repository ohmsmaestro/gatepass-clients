import {
  addDaysToDayKey,
  firstNameOf,
  plural,
  todayDayKey,
} from "@gatepass/core";
import type {
  AccessSuspension,
  ResidentDetail,
  ResidentRow,
  ResidentStatus,
} from "@/api/interfaces/residents";
import type { HouseholdMember, HouseholdStaff } from "@/api/interfaces/units";
import type { PauseUntilChoice } from "@/schema/resident";
import { SUSPENSION_REASON_OPTIONS } from "@/schema/resident";
import {
  formatDayAndMonth,
  formatFullMonthAndYear,
  formatPhone,
} from "./format";
import type { BadgeContent } from "./people";
import { statusBadge } from "./status";

/**
 * The words and badge tones of the residents pages (189–191). Residents
 * are read-only for the estate; rent is a status only.
 */

/** "● Active", "● Access paused", "Tenancy ended", "Invite waiting". */
export function residentStatusBadge(status: ResidentStatus): BadgeContent {
  return statusBadge("resident", status);
}

const TENANT_ROLE = "tenant";

/**
 * The Status cell of a row. A staff row whose pass is live says whether
 * the person is in the estate now (`presence`: "Inside" / "Out"); every
 * other row, and a paused staff pass, shows the resident status.
 */
export function residentRowStatusBadge(residentRow: ResidentRow): BadgeContent {
  if (
    isStaffRow(residentRow) &&
    residentRow.status === "ACTIVE" &&
    residentRow.presence
  ) {
    return staffPresenceBadge(residentRow.presence);
  }
  return residentStatusBadge(residentRow.status);
}

/** A row of the staff or paused tab that is a staff pass, not a tenancy. */
export function isStaffRow(residentRow: ResidentRow): boolean {
  return residentRow.role.trim().toLowerCase() !== TENANT_ROLE;
}

const CLOCK_RANGE_PATTERN = /\b(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})\b/g;

/** "08:00" as the design writes a time of day: "8 am", "8:30 am". */
function shortTimeOfDay(hourText: string, minuteText: string): string {
  const hour24 = Number(hourText) % 24;
  const period = hour24 >= 12 ? "pm" : "am";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return minuteText === "00"
    ? `${hour12} ${period}`
    : `${hour12}:${minuteText} ${period}`;
}

/**
 * A staff member's schedule as the artboards write it. The platform
 * sends the days and a 24-hour window ("Mon, Wed, Fri · 08:00–16:00");
 * the console shows 12-hour times everywhere ("Mon, Wed, Fri · 8 am – 4 pm").
 * Text with no 24-hour window is shown as sent.
 */
export function staffScheduleText(schedule: string): string {
  return schedule.replace(
    CLOCK_RANGE_PATTERN,
    (
      _window,
      startHour: string,
      startMinute: string,
      endHour: string,
      endMinute: string,
    ) =>
      `${shortTimeOfDay(startHour, startMinute)} – ${shortTimeOfDay(endHour, endMinute)}`,
  );
}

/**
 * Under the name: "Tenant · +234 803 412 7781",
 * "Driver · Mon, Wed, Fri · 8 am – 2 pm" (a staff row's `schedule`),
 * "Tenant · moved out", "Tenant · invited".
 */
export function residentRowDescription(residentRow: ResidentRow): string {
  if (isStaffRow(residentRow) && residentRow.schedule) {
    return `${residentRow.role} · ${staffScheduleText(residentRow.schedule)}`;
  }
  if (residentRow.status === "ENDED") {
    return `${residentRow.role} · moved out`;
  }
  if (residentRow.status === "INVITE_WAITING") {
    return `${residentRow.role} · invited`;
  }
  const contactText = residentRow.phone
    ? formatPhone(residentRow.phone)
    : (residentRow.phoneMasked ??
      (isStaffRow(residentRow) ? unitLabelAsDrawn(residentRow.unitLabel) : ""));
  return [residentRow.role, contactText].filter(Boolean).join(" · ");
}

/** "Flat 3, Block B" is drawn "Flat 3 · Block B" in a table cell. */
export function unitLabelAsDrawn(unitLabel: string): string {
  return unitLabel.replace(", ", " · ");
}

/**
 * "3 people", "1 person"; a staff row names the resident who made the
 * pass ("Staff of Adaeze"); a dash once nobody lives there.
 */
export function residentHouseholdText(residentRow: ResidentRow): string {
  if (isStaffRow(residentRow)) {
    // Proposed copy
    return residentRow.hostName ? `Staff of ${residentRow.hostName}` : "Staff";
  }
  const livesThere =
    residentRow.status === "ACTIVE" || residentRow.status === "PAUSED";
  return livesThere && residentRow.household > 0
    ? plural(residentRow.household, "person", "people")
    : "—";
}

/** The status of the page's header, from the tenancy and its pause. */
export function residentDetailStatus(
  residentDetail: ResidentDetail,
): ResidentStatus {
  const { status } = residentDetail.tenant;
  if (status === "INVITED") {
    return "INVITE_WAITING";
  }
  if (status === "ENDED" || status === "CANCELLED") {
    return "ENDED";
  }
  return residentDetail.suspension?.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
}

/** "Tenant · House 12 · since January 2024 · invited by Emeka Okafor" */
export function residentSubtitle(
  tenant: ResidentDetail["tenant"],
  status: ResidentStatus,
): string {
  const tenancyText =
    status === "INVITE_WAITING"
      ? "invited, not joined yet"
      : status === "ENDED"
        ? "tenancy ended"
        : tenant.since
          ? `since ${formatFullMonthAndYear(tenant.since)}`
          : null;
  return [
    "Tenant",
    unitLabelAsDrawn(tenant.unitLabel),
    tenancyText,
    tenant.landlordName ? `invited by ${tenant.landlordName}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** "Any time" or "With an adult" (a child). */
export function accessRuleLabel(
  accessRule: HouseholdMember["accessRule"],
): string {
  return accessRule === "WITH_AN_ADULT" ? "With an adult" : "Any time";
}

const GENERIC_HOUSEHOLD_TYPE = "household";

/**
 * Under a household member's name: the masked phone, or what the tenant
 * called them ("Child · 9", "Husband · +234 811 ••• 3302").
 */
export function householdMemberDescription(
  householdMember: HouseholdMember,
): string {
  const relationship =
    householdMember.type.trim().toLowerCase() === GENERIC_HOUSEHOLD_TYPE
      ? null
      : householdMember.type;
  return [relationship, householdMember.phoneMasked]
    .filter(Boolean)
    .join(" · ");
}

/** "Active", "Pending" (not joined yet) or "Removed". */
export function householdMemberBadge(
  status: HouseholdMember["status"],
): BadgeContent {
  return statusBadge(
    "householdMember",
    status === "ACTIVE" || status === "PENDING" ? status : "REMOVED",
  );
}

/** "● Inside" or "Out". */
export function staffPresenceBadge(
  presence: HouseholdStaff["presence"],
): BadgeContent {
  return statusBadge("staffPresence", presence === "INSIDE" ? "INSIDE" : "OUT");
}

/** "Event · 25 guests", "Events · 60 guests"; "Events" when there was none. */
export function eventTileLabel(events: number, eventGuests: number): string {
  if (events === 0) {
    return "Events";
  }
  return `${events === 1 ? "Event" : "Events"} · ${plural(eventGuests, "guest")}`;
}

export function suspensionReasonLabel(
  reason: AccessSuspension["reason"],
): string {
  return (
    SUSPENSION_REASON_OPTIONS.find(
      (reasonOption) => reasonOption.value === reason,
    )?.label ?? "Other"
  );
}

/** "Gate access paused since 24 Dec · Estate rules breach · until you lift it" */
export function pausedSinceText(suspension: AccessSuspension): string {
  return [
    `Gate access paused since ${formatDayAndMonth(suspension.createdAt)}`,
    suspensionReasonLabel(suspension.reason),
    suspension.untilAt
      ? `until ${formatDayAndMonth(suspension.untilAt)}`
      : "until you lift it",
  ].join(" · ");
}

const LAGOS_END_OF_DAY = "T23:59:59+01:00";
const DAYS_IN_A_WEEK = 7;
const DAYS_IN_A_MONTH = 30;

/**
 * The `until` of a pause: the end of its last day in estate time, or
 * `null` for "I lift it".
 */
export function pauseUntilTimestamp(
  until: PauseUntilChoice,
  untilDate: string,
): string | null {
  if (until === "UNTIL_LIFTED") {
    return null;
  }
  const lastDayKey =
    until === "PICK_A_DATE"
      ? untilDate
      : addDaysToDayKey(
          todayDayKey(),
          until === "DAYS_7" ? DAYS_IN_A_WEEK : DAYS_IN_A_MONTH,
        );
  return new Date(`${lastDayKey}${LAGOS_END_OF_DAY}`).toISOString();
}

/**
 * "Adaeze’s 4 active passes stop working and staff can’t enter. The
 * household can still come home." The count comes from the unit; without
 * it the sentence names no number.
 */
export function pauseConsequenceText(
  tenantName: string,
  activePasses: number | undefined,
): string {
  const firstName = firstNameOf(tenantName);
  const passesText =
    activePasses === undefined
      ? `${firstName}’s active passes stop`
      : activePasses === 1
        ? `${firstName}’s 1 active pass stops`
        : `${firstName}’s ${activePasses} active passes stop`;
  return `${passesText} working and staff can’t enter. The household can still come home.`;
}

/** "Gate access paused for House 12 · 4 passes stopped" */
export function accessPausedMessage(
  unitLabel: string,
  passesAffected: number,
): string {
  const pausedText = `Gate access paused for ${unitLabelAsDrawn(unitLabel)}`;
  return passesAffected > 0
    ? `${pausedText} · ${plural(passesAffected, "pass", "passes")} stopped`
    : pausedText;
}
