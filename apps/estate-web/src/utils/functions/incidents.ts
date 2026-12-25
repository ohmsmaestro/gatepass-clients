import { addDaysToDayKey, lagosDayKey, todayDayKey } from "@gatepass/core";
import type {
  IncidentActiveEmergency,
  IncidentCategory,
  IncidentDateRange,
  IncidentDetail,
  IncidentRow,
  IncidentStatus,
  IncidentTimelineEvent,
} from "@/api/interfaces/incidents";
import type { TimelineItem } from "@/components/ui/timeline";
import { formatDayAndMonth, formatTime } from "./format";
import { joinWithAnd } from "./people";
import type { StatusTone } from "./status";

export const INCIDENTS_PATH = "/incidents";

/** People named in a sentence before the rest become "and 3 others". */
const NAMED_PEOPLE_LIMIT = 3;

interface BadgeContent {
  label: string;
  tone: StatusTone;
  hasDot: boolean;
}

/** "Emergency" red · "Gate" amber · "Visit" grey · "Estate" navy. */
export function incidentCategoryBadge(category: IncidentCategory): {
  label: string;
  tone: StatusTone;
} {
  switch (category) {
    case "EMERGENCY":
      return { label: "Emergency", tone: "danger" };
    case "GATE":
      return { label: "Gate", tone: "warning" };
    case "VISIT":
      return { label: "Visit", tone: "neutral" };
    default:
      return { label: "Estate", tone: "info" };
  }
}

/**
 * "● Open" (red on an emergency alert, amber otherwise) · "● Watching"
 * navy · "Closed" green · "Cancelled" grey (the guard said they are safe).
 */
export function incidentStatusBadge(
  status: IncidentStatus,
  category: IncidentCategory,
): BadgeContent {
  switch (status) {
    case "OPEN":
      return {
        label: "Open",
        tone: category === "EMERGENCY" ? "danger" : "warning",
        hasDot: true,
      };
    case "WATCHING":
      return { label: "Watching", tone: "info", hasDot: true };
    case "CLOSED":
      return { label: "Closed", tone: "success", hasDot: false };
    default:
      return { label: "Cancelled", tone: "neutral", hasDot: false };
  }
}

/** Open or being watched: it can still be closed. */
export function isIncidentOpen(status: IncidentStatus): boolean {
  return status === "OPEN" || status === "WATCHING";
}

/** The round tag of a row: red on an emergency, amber while a gate report is open. */
export function incidentTagTone(incidentRow: IncidentRow): StatusTone {
  if (incidentRow.category === "EMERGENCY") {
    return "danger";
  }
  return incidentRow.category === "GATE" && incidentRow.status === "OPEN"
    ? "warning"
    : "neutral";
}

/** "2:48 pm" today, "Yesterday", else "22 Dec". */
export function incidentRaisedText(raisedAt: string): string {
  const raisedDay = lagosDayKey(raisedAt);
  const today = todayDayKey();
  if (raisedDay === today) {
    return formatTime(raisedAt);
  }
  return raisedDay === addDaysToDayKey(today, -1)
    ? "Yesterday"
    : formatDayAndMonth(raisedAt);
}

/** "today 2:48 pm", "yesterday 2:48 pm", else "22 Dec 2:48 pm" (the subtitle of 169). */
export function incidentRaisedSentence(raisedAt: string): string {
  const raisedDay = lagosDayKey(raisedAt);
  const today = todayDayKey();
  let dayText = formatDayAndMonth(raisedAt);
  if (raisedDay === today) {
    dayText = "today";
  } else if (raisedDay === addDaysToDayKey(today, -1)) {
    dayText = "yesterday";
  }
  return `${dayText} ${formatTime(raisedAt)}`;
}

/** The first and last day (`YYYY-MM-DD`, estate time) of the date chip's range. */
export function incidentRangeDays(range: IncidentDateRange): {
  from: string;
  to: string;
} {
  const today = todayDayKey();
  switch (range) {
    case "LAST_30_DAYS":
      return { from: addDaysToDayKey(today, -29), to: today };
    case "LAST_3_MONTHS":
      return { from: addDaysToDayKey(today, -89), to: today };
    case "THIS_YEAR":
      return { from: `${today.slice(0, 4)}-01-01`, to: today };
    default:
      return { from: `${today.slice(0, 7)}-01`, to: today };
  }
}

/** "Mr Bayo and Ibrahim"; "Musa, Mr Bayo, Ibrahim and 3 others". */
export function namedPeople(names: string[]): string {
  if (names.length <= NAMED_PEOPLE_LIMIT) {
    return joinWithAnd(names);
  }
  const otherCount = names.length - NAMED_PEOPLE_LIMIT;
  return `${names.slice(0, NAMED_PEOPLE_LIMIT).join(", ")} and ${otherCount} ${otherCount === 1 ? "other" : "others"}`;
}

/** "raised 2:48 pm by Musa · seen by Mr Bayo and Ibrahim". */
export function emergencyBannerText(
  activeEmergency: IncidentActiveEmergency,
): string {
  const raisedText = `raised ${formatTime(activeEmergency.raisedAt)} by ${activeEmergency.raisedByFirstName}`;
  return activeEmergency.seenBy.length > 0
    ? `${raisedText} · seen by ${namedPeople(activeEmergency.seenBy)}`
    : `${raisedText} · not seen yet`;
}

/** "INC-0413 closed · Musa, Mr Bayo and Ibrahim were told". */
export function incidentClosedMessage(
  reference: string,
  toldNames: string[],
): string {
  if (toldNames.length === 0) {
    return `${reference} closed`;
  }
  return `${reference} closed · ${namedPeople(toldNames)} ${toldNames.length === 1 ? "was" : "were"} told`;
}

/** "Gate 1 · Main entrance" → "Gate 1". */
function placeNameOf(where: string): string {
  return where.split(" · ")[0]?.trim() ?? "";
}

/** The page title: "Emergency alert · Gate 1", "Refused ID · Gate 1". */
export function incidentTitle(incidentDetail: IncidentDetail): string {
  const placeName = placeNameOf(incidentDetail.where);
  const titleStart =
    incidentDetail.category === "EMERGENCY"
      ? "Emergency alert"
      : incidentDetail.typeLabel;
  return placeName ? `${titleStart} · ${placeName}` : titleStart;
}

/** "2 of 6 · not you yet" / "3 of 6 · including you". */
export function seenByText(recipients: IncidentDetail["recipients"]): string {
  return `${recipients.seen} of ${recipients.total} · ${recipients.youSeen ? "including you" : "not you yet"}`;
}

/** The heading of a timeline entry; the platform's sentence is its second line. */
function timelineTitle(
  timelineEvent: IncidentTimelineEvent,
  incidentDetail: IncidentDetail,
): string {
  const actorName = timelineEvent.actor.name;
  const placeName = placeNameOf(incidentDetail.where);
  switch (timelineEvent.type) {
    case "RAISED":
      if (incidentDetail.category === "EMERGENCY") {
        return placeName
          ? `Emergency alert sent from ${placeName}`
          : "Emergency alert sent";
      }
      return `Raised by ${actorName}`;
    case "ALERTED":
      return incidentDetail.recipients.total === 1
        ? "1 person alerted"
        : `${incidentDetail.recipients.total} people alerted`;
    case "DELIVERED":
      return `Delivered to ${actorName}`;
    case "SEEN":
      return `${actorName} saw it`;
    case "ON_THE_WAY":
      return `${actorName} is on the way`;
    case "ARRIVED":
      return placeName
        ? `${actorName} arrived at ${placeName}`
        : `${actorName} arrived`;
    case "NOTE":
      return `Note from ${actorName}`;
    case "REASSIGNED":
      return `Owner changed by ${actorName}`;
    case "WATCHLISTED":
      return `Added to the watchlist by ${actorName}`;
    case "CLOSED":
      return `Closed by ${actorName}`;
    case "REOPENED":
      return `Reopened by ${actorName}`;
    default:
      return `Cancelled by ${actorName}`;
  }
}

function timelineTone(
  timelineEvent: IncidentTimelineEvent,
  category: IncidentCategory,
): StatusTone {
  switch (timelineEvent.type) {
    case "RAISED":
      return category === "EMERGENCY" ? "danger" : "warning";
    case "ALERTED":
    case "DELIVERED":
      return "warning";
    case "SEEN":
    case "ON_THE_WAY":
    case "ARRIVED":
    case "CLOSED":
      return "success";
    case "NOTE":
      return "info";
    default:
      return "neutral";
  }
}

/** The "What happened" entries, oldest first, as the platform sent them. */
export function incidentTimelineItems(
  incidentDetail: IncidentDetail,
): TimelineItem[] {
  return incidentDetail.timeline.map((timelineEvent) => ({
    key: timelineEvent.id,
    title: timelineTitle(timelineEvent, incidentDetail),
    time: formatTime(timelineEvent.at),
    detail:
      timelineEvent.type === "NOTE" && timelineEvent.text
        ? `“${timelineEvent.text}”`
        : (timelineEvent.text ?? undefined),
    tone: timelineTone(timelineEvent, incidentDetail.category),
  }));
}

/* ------------------------------------------------------------------ */
/* Changes made away from the list                                     */
/* ------------------------------------------------------------------ */

const incidentChangeListeners = new Set<() => void>();

/**
 * "Undo" in the closed toast outlives the page that showed it: the list
 * and detail pages hear that an incident changed and read it again.
 */
export function subscribeToIncidentChanges(handleChange: () => void) {
  incidentChangeListeners.add(handleChange);
  return () => {
    incidentChangeListeners.delete(handleChange);
  };
}

export function announceIncidentChange() {
  incidentChangeListeners.forEach((handleChange) => handleChange());
}
