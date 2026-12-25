import type {
  EstateTarget,
  EstateTone,
  GateActivityRow,
  VisitCategory,
} from "@/api/interfaces/gate";
import { formatTime } from "./format";
import type { BadgeContent } from "./people";
import type { StatusTone } from "./status";

const MINUTES_PER_HOUR = 60;

/** How long someone stayed, as the gate log writes it: "38 m", "2 h 35 m". */
export function formatStay(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = Math.round(totalMinutes % MINUTES_PER_HOUR);
  if (hours === 0) {
    return `${minutes} m`;
  }
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} m`;
}

/** "2:14 pm" → "2:14": the time inside a "Left 12:49" badge. */
function clockOnly(timestamp: string): string {
  return formatTime(timestamp).replace(/\s?(am|pm)$/i, "");
}

/**
 * The status badge of a gate log row (estate PRD 6.4): Inside (green),
 * "Left 12:49" (grey), Overstayed (amber), Turned away (red), Incident
 * (amber), Event live (purple). The platform picks the one status per row;
 * an exit always reads "Left HH:MM" (D-20).
 */
export function gateStatusBadge(
  gateActivityRow: GateActivityRow,
): BadgeContent {
  switch (gateActivityRow.statusKind) {
    case "INSIDE":
      return { label: "Inside", tone: "success" };
    case "OVERSTAYED":
      return { label: "Overstayed", tone: "warning" };
    case "TURNED_AWAY":
      return { label: "Turned away", tone: "danger" };
    case "INCIDENT":
      return { label: "Incident", tone: "warning" };
    case "EVENT_LIVE":
      return { label: "Event live", tone: "purple" };
    case "LEFT":
    default:
      return {
        label: gateActivityRow.leftAt
          ? `Left ${clockOnly(gateActivityRow.leftAt)}`
          : "Left",
        tone: "neutral",
      };
  }
}

/**
 * The avatar tint of a gate log row: red when turned away, amber for an
 * incident or an overstay, purple for events and staff, blue for a
 * delivery, grey for a walk-in, green for a guest.
 */
export function gateAvatarTone(
  gateActivityRow: Pick<GateActivityRow, "statusKind" | "category">,
): StatusTone | undefined {
  if (gateActivityRow.statusKind === "TURNED_AWAY") {
    return "danger";
  }
  if (
    gateActivityRow.statusKind === "INCIDENT" ||
    gateActivityRow.statusKind === "OVERSTAYED"
  ) {
    return "warning";
  }
  return categoryTone(gateActivityRow.category);
}

function categoryTone(category: VisitCategory): StatusTone | undefined {
  switch (category) {
    case "EVENT_GUEST":
    case "STAFF":
      return "purple";
    case "DELIVERY":
      return "info";
    case "WALK_IN":
      return "neutral";
    default:
      return undefined;
  }
}

const CATEGORY_LABELS: Record<VisitCategory, string> = {
  GUEST: "Guest",
  DELIVERY: "Delivery",
  STAFF: "Staff",
  EVENT_GUEST: "Event guest",
  WALK_IN: "Walk-in",
};

export function visitCategoryLabel(category: VisitCategory): string {
  return CATEGORY_LABELS[category];
}

/** "Guest pass · 482 913": the second line of the visitor cell. */
export function visitorDescription(gateActivityRow: GateActivityRow): string {
  return gateActivityRow.detail
    ? `${gateActivityRow.passTypeLabel} · ${gateActivityRow.detail}`
    : gateActivityRow.passTypeLabel;
}

const TONES: Record<EstateTone, StatusTone> = {
  GREEN: "success",
  AMBER: "warning",
  RED: "danger",
  NAVY: "info",
  BLUE: "info",
  PURPLE: "purple",
  GREY: "neutral",
};

/** The platform's colour word as one of the console's badge tones. */
export function toneOf(estateTone: EstateTone): StatusTone {
  return TONES[estateTone] ?? "neutral";
}

/** A visit opens as a drawer over the gate log, not as a page. */
const VISIT_ROUTE = "/gate-activity/visits/:id";

/**
 * The console address of a platform deep link (`{ route, params }`):
 * `:name` segments are filled from the values and the rest become the
 * query. `/gate-activity/visits/:id` is the visit drawer. `null` for a
 * route that is not a console path, so nothing is linked.
 */
export function pathOfTarget(target: EstateTarget | undefined): string | null {
  if (!target || !target.route.startsWith("/")) {
    return null;
  }
  const targetValues = Object.entries(target.params ?? {}).filter(
    (entry): entry is [string, string | number | boolean] =>
      ["string", "number", "boolean"].includes(typeof entry[1]),
  );
  if (target.route === VISIT_ROUTE) {
    const visitId = targetValues.find(([valueName]) => valueName === "id");
    return visitId
      ? `/gate-activity?visit=${encodeURIComponent(String(visitId[1]))}`
      : "/gate-activity";
  }

  let path = target.route;
  const queryParameters = new URLSearchParams();
  for (const [valueName, value] of targetValues) {
    const segment = `:${valueName}`;
    if (path.includes(segment)) {
      path = path.replace(segment, encodeURIComponent(String(value)));
    } else {
      queryParameters.set(valueName, String(value));
    }
  }
  // A segment the platform sent no value for cannot be opened.
  if (path.includes("/:")) {
    return null;
  }
  const queryText = queryParameters.toString();
  return queryText ? `${path}?${queryText}` : path;
}

/** "0.2 s": how long a pass took to check. */
export function formatCheckTime(milliseconds: number): string {
  return `${(milliseconds / 1000).toFixed(1)} s`;
}
