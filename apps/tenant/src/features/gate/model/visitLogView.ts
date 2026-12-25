import type { Schema } from "@gatepass/api-client";
import {
  formatDayAndDate,
  formatDuration,
  formatTime,
  lagosDayKey,
} from "@gatepass/core";
import type { AvatarTone } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";

/** 28 · Visit log: filters, day groups and the words of a row, as pure rules. */
export type Visit = Schema<"TenantVisit">;
export type VisitCategory = Visit["category"];
export type VisitStats = Schema<"TenantVisitListResponse">["stats"];

/** "Download log": `POST /tenant/visits/export` (TEN-162). */
export const VISIT_LOG_EXPORT_ENABLED = true;

/**
 * The file the download asks for. The platform prepares the log as CSV
 * only for now; `PDF` is answered `422 VALIDATION_FAILED`.
 */
export const VISIT_LOG_EXPORT_FORMAT = "CSV";

/** The chips of the log. Event guests are listed under "Guest". */
export type VisitFilter = "ALL" | "GUEST" | "DELIVERY" | "STAFF" | "WALK_IN";

export const VISIT_FILTERS: readonly VisitFilter[] = [
  "ALL",
  "GUEST",
  "DELIVERY",
  "STAFF",
  "WALK_IN",
];

/**
 * What a chip asks the platform for. "Guest" asks for everything and is
 * narrowed on the phone, because one request carries one category and the
 * chip covers two (`GUEST` and `EVENT_GUEST`).
 */
export function categoryForFilter(
  filter: VisitFilter,
): VisitCategory | undefined {
  return filter === "ALL" || filter === "GUEST" ? undefined : filter;
}

export function visitMatchesFilter(visit: Visit, filter: VisitFilter): boolean {
  switch (filter) {
    case "ALL":
      return true;
    case "GUEST":
      return visit.category === "GUEST" || visit.category === "EVENT_GUEST";
    default:
      return visit.category === filter;
  }
}

const AVATAR_TONES: Record<VisitCategory, AvatarTone> = {
  GUEST: "tint",
  EVENT_GUEST: "pink",
  DELIVERY: "amber",
  STAFF: "purple",
  WALK_IN: "navy",
};

/** The colour of the initials: one per kind of visitor, as on Home and Passes. */
export function visitAvatarTone(visit: Visit): AvatarTone {
  return AVATAR_TONES[visit.category];
}

export function visitDisplayName(visit: Visit): string {
  return visit.visitor.trim() || copy.gate.visitLog.unknownVisitor;
}

/** The time a visit is filed under: entry, else exit. */
function visitTime(visit: Visit): string | null {
  return visit.in ?? visit.out;
}

/**
 * The grey line of a row: "Guest · Gate 1", "Walk-in · Approved · Gate 1",
 * "Delivery · Gate 2 · 9 min". Only what the contract carries is shown.
 */
export function visitMetaLine(visit: Visit): string {
  const logCopy = copy.gate.visitLog;
  const parts: string[] = [logCopy.category[visit.category]];
  if (visit.outcome === "TURNED_AWAY") {
    parts.push(logCopy.turnedAway);
  } else if (visit.category === "WALK_IN") {
    parts.push(
      visit.outcome === "ADMITTED"
        ? logCopy.walkInApproved
        : logCopy.walkInDeclined,
    );
  }
  if (visit.gate.trim() !== "") {
    parts.push(visit.gate);
  }
  if (visit.overstayed) {
    parts.push(logCopy.overstayed);
  } else if (visit.in !== null && visit.out !== null) {
    const minutesOnSite =
      (Date.parse(visit.out) - Date.parse(visit.in)) / 60_000;
    if (Number.isFinite(minutesOnSite) && minutesOnSite >= 1) {
      parts.push(logCopy.minutesOnSite(formatDuration(minutesOnSite)));
    }
  }
  return parts.join(" · ");
}

export interface VisitTimes {
  /** "In 2:14 pm" or "Denied 8:15 pm". */
  first: string;
  /** "Out 3:05 pm" or "On site". */
  second?: string;
  isDenied: boolean;
  isOnSite: boolean;
}

/** The right-hand lines of a row. */
export function visitTimes(visit: Visit): VisitTimes {
  const logCopy = copy.gate.visitLog;
  if (visit.outcome !== "ADMITTED") {
    const deniedTime = visitTime(visit);
    return {
      first: deniedTime
        ? logCopy.deniedAt(formatTime(deniedTime))
        : logCopy.deniedNoTime,
      isDenied: true,
      isOnSite: false,
    };
  }
  const isOnSite = visit.in !== null && visit.out === null;
  return {
    first: visit.in ? logCopy.inAt(formatTime(visit.in)) : "",
    second: visit.out
      ? logCopy.outAt(formatTime(visit.out))
      : isOnSite
        ? logCopy.onSite
        : undefined,
    isDenied: false,
    isOnSite,
  };
}

export interface VisitDayGroup {
  key: string;
  /** "TODAY", "YESTERDAY", then "WED 23 DEC". */
  label: string;
  visits: Visit[];
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** Groups the log by Lagos day, in the order the platform sent it (newest first). */
export function groupVisitsByDay(
  visits: readonly Visit[],
  now: Date,
): VisitDayGroup[] {
  const logCopy = copy.gate.visitLog;
  const todayKey = lagosDayKey(now);
  const yesterdayKey = lagosDayKey(now.getTime() - MILLISECONDS_PER_DAY);
  const groups: VisitDayGroup[] = [];
  for (const visit of visits) {
    const time = visitTime(visit);
    const lastGroup = groups[groups.length - 1];
    // A visit without a time stays with the day of the one before it.
    const dayKey = time ? lagosDayKey(time) : (lastGroup?.key ?? "undated");
    if (lastGroup && lastGroup.key === dayKey) {
      lastGroup.visits.push(visit);
      continue;
    }
    groups.push({
      key: dayKey,
      label:
        time === null
          ? logCopy.undated
          : dayKey === todayKey
            ? logCopy.today
            : dayKey === yesterdayKey
              ? logCopy.yesterday
              : formatDayAndDate(time).toUpperCase(),
      visits: [visit],
    });
  }
  return groups;
}
