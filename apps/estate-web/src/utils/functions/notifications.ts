import { addDaysToDayKey, lagosDayKey, todayDayKey } from "@gatepass/core";
import type {
  ConsoleNotification,
  NotificationTab,
} from "@/api/interfaces/notifications";
import { formatDayAndMonth, formatTime } from "./format";
import { mondayOf } from "./roster";

export const NOTIFICATION_TABS: { value: NotificationTab; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "SECURITY", label: "Security" },
  { value: "PEOPLE", label: "People" },
  { value: "MONEY", label: "Money" },
];

/** Notifications of one day, under "TODAY", "YESTERDAY" or "22 Dec". */
export interface NotificationGroup {
  dayKey: string;
  label: string;
  notifications: ConsoleNotification[];
}

/** The inbox, already newest first, cut into its days in estate time. */
export function notificationGroupsOf(
  notifications: ConsoleNotification[],
): NotificationGroup[] {
  const today = todayDayKey();
  const yesterday = addDaysToDayKey(today, -1);
  const groups: NotificationGroup[] = [];
  for (const notification of notifications) {
    const dayKey = lagosDayKey(notification.createdAt);
    const lastGroup = groups[groups.length - 1];
    if (lastGroup?.dayKey === dayKey) {
      lastGroup.notifications.push(notification);
      continue;
    }
    groups.push({
      dayKey,
      label:
        dayKey === today
          ? "Today"
          : dayKey === yesterday
            ? "Yesterday"
            : formatDayAndMonth(notification.createdAt),
      notifications: [notification],
    });
  }
  return groups;
}

/** The time on the right of a row; the group above it names the day. */
export function notificationTimeText(
  notification: ConsoleNotification,
): string {
  return formatTime(notification.createdAt);
}

const ROUTE_PARAMETER = /:([A-Za-z]+)/g;

type NotificationData = ConsoleNotification["data"];

/** A non-empty text field of the notification's `data`, or `null`. */
function dataTextOf(data: NotificationData, fieldName: string): string | null {
  const fieldValue = data[fieldName];
  return typeof fieldValue === "string" && fieldValue !== ""
    ? fieldValue
    : null;
}

/** `/guards/<id>` when the id is known, else the list. */
function recordPath(listPath: string, recordId: string | null): string {
  return recordId ? `${listPath}/${encodeURIComponent(recordId)}` : listPath;
}

/** `data.route` with its parameters filled from the ids beside it. */
function routePathOf(data: NotificationData): string | null {
  const route = dataTextOf(data, "route");
  if (!route?.startsWith("/")) {
    return null;
  }
  const idValues = Object.entries(data)
    .filter(
      (dataEntry): dataEntry is [string, string] =>
        dataEntry[0].endsWith("Id") && typeof dataEntry[1] === "string",
    )
    .map(([, idValue]) => idValue);
  let isComplete = true;
  const path = route.replace(ROUTE_PARAMETER, (_, parameterName: string) => {
    const parameterValue = dataTextOf(data, parameterName) ?? idValues[0];
    if (!parameterValue) {
      isComplete = false;
      return "";
    }
    return encodeURIComponent(parameterValue);
  });
  return isComplete ? path : null;
}

/**
 * The page a notification of this type opens, built from the ids the
 * platform writes into `data` for it (`NotificationPlanningService`,
 * `IncidentNotificationPlanner`, `GateNotificationPlanner`,
 * `RosterNotificationPlanner` in gatepass-api). The platform sends no
 * `data.route` today, so the type decides:
 *
 * | Type | `data` | Opens |
 * |---|---|---|
 * | `INCIDENT_RAISED`, `SOS_RAISED`, `SOS_UPDATE`, `INCIDENT_CLOSED` | `incidentId`, `reference` | the incident |
 * | `WATCHLIST_MATCH` | fields of the gate event (`visitId` when one was made) | the visit's drawer, else the watchlist |
 * | `GATE_PHONE_OFFLINE` | `gateId`, `deviceId` | Guards & gates |
 * | `GUARD_ENROLLED`, `GUARD_LOCKOUT`, `SHIFT_REPORT` | `guardId` | the guard |
 * | `ROSTER_GAP` | `shiftId`, `startsAt`, `gateId` | the roster week with the shift's assign drawer |
 * | `LANDLORD_JOINED`, `LANDLORD_INVITE_EXPIRED` | `inviteId` | Landlords |
 * | `TENANT_INVITED_BY_LANDLORD`, `PHONE_CHANGED` | `inviteId` / none | Residents |
 * | `LEVY_PAID`, `LEVY_FULLY_PAID`, `LEVY_BILLED`, `LEVY_REMINDER` | `levyId` when sent | the levy, else Levies & payments |
 * | `PAYMENT_RECEIVED`, `PAYMENT_FAILED` | none | Levies & payments |
 * | `ANNOUNCEMENT` | none | Announcements |
 * | `DAILY_SUMMARY`, `MONTHLY_REPORT`, `DATA_EXPORT_READY` | none | Reports |
 * | `TEAM_INVITE`, `TEAM_CHANGED` | none / `memberId`, `change` | Team & roles |
 * | `SETTLEMENT_ACCOUNT_CHANGED` | `payoutAccountId`, `holdUntil?` | Settings — Estate & gates (the estate account) |
 * | `NEW_DEVICE_SIGNIN`, `PASSWORD_CHANGED`, `SESSION_REUSE_DETECTED` | none | My account |
 *
 * Every target is a console route, so the route guard still decides
 * whether the role may open it.
 */
function typePathOf(notificationType: string, data: NotificationData) {
  switch (notificationType) {
    case "INCIDENT_RAISED":
    case "SOS_RAISED":
    case "SOS_UPDATE":
    case "INCIDENT_CLOSED":
      return recordPath("/incidents", dataTextOf(data, "incidentId"));
    case "WATCHLIST_MATCH": {
      const visitId = dataTextOf(data, "visitId");
      return visitId
        ? `/gate-activity?visit=${encodeURIComponent(visitId)}`
        : "/watchlist";
    }
    case "GATE_PHONE_OFFLINE":
      return "/guards";
    case "GUARD_ENROLLED":
    case "GUARD_LOCKOUT":
    case "SHIFT_REPORT":
      return recordPath("/guards", dataTextOf(data, "guardId"));
    case "ROSTER_GAP": {
      const shiftId = dataTextOf(data, "shiftId");
      const startsAt = dataTextOf(data, "startsAt");
      const rosterParameters = new URLSearchParams();
      if (startsAt && !Number.isNaN(Date.parse(startsAt))) {
        rosterParameters.set("week", mondayOf(lagosDayKey(startsAt)));
      }
      if (shiftId) {
        rosterParameters.set("assign", shiftId);
      }
      const rosterQuery = rosterParameters.toString();
      return rosterQuery ? `/roster?${rosterQuery}` : "/roster";
    }
    case "LANDLORD_JOINED":
    case "LANDLORD_INVITE_EXPIRED":
      return "/landlords";
    case "TENANT_INVITED_BY_LANDLORD":
    case "PHONE_CHANGED":
      return "/residents";
    case "LEVY_PAID":
    case "LEVY_FULLY_PAID":
    case "LEVY_BILLED":
    case "LEVY_REMINDER":
      return recordPath("/levies", dataTextOf(data, "levyId"));
    case "PAYMENT_RECEIVED":
    case "PAYMENT_FAILED":
      return "/levies";
    case "ANNOUNCEMENT":
      return "/announcements";
    case "DAILY_SUMMARY":
    case "MONTHLY_REPORT":
    case "DATA_EXPORT_READY":
      return "/reports";
    case "TEAM_INVITE":
    case "TEAM_CHANGED":
      return "/settings/team";
    case "SETTLEMENT_ACCOUNT_CHANGED":
      return "/settings/estate";
    case "NEW_DEVICE_SIGNIN":
    case "PASSWORD_CHANGED":
    case "SESSION_REUSE_DETECTED":
      return "/settings/account";
    default:
      return null;
  }
}

/**
 * Where a notification leads. A `data.route` is honoured when the
 * platform sends one (the contract's example does); otherwise the page is
 * built from the notification's `type` and the ids in `data`. `null` when
 * the notification names no page of the console: the row is then only
 * marked read.
 */
export function notificationPath(
  notification: ConsoleNotification,
): string | null {
  return (
    routePathOf(notification.data) ??
    typePathOf(notification.type, notification.data)
  );
}

const NOTIFICATION_CATEGORIES: readonly string[] = [
  "GATE",
  "MONEY",
  "SECURITY",
  "PEOPLE",
  "SYSTEM",
];

/**
 * The inbox row carried by a `notification.created` realtime event, or
 * `null` when the payload is not one (events are hints; a payload that
 * cannot be read is answered by reading the inbox again).
 */
export function notificationFromEvent(
  eventData: Record<string, unknown>,
): ConsoleNotification | null {
  const { id, type, category, title, body, createdAt, readAt, data } =
    eventData;
  if (
    typeof id !== "string" ||
    typeof type !== "string" ||
    typeof category !== "string" ||
    !NOTIFICATION_CATEGORIES.includes(category) ||
    typeof title !== "string" ||
    typeof body !== "string" ||
    typeof createdAt !== "string"
  ) {
    return null;
  }
  return {
    id,
    type,
    category: category as ConsoleNotification["category"],
    title,
    body,
    data:
      typeof data === "object" && data !== null
        ? (data as ConsoleNotification["data"])
        : {},
    readAt: typeof readAt === "string" ? readAt : null,
    createdAt,
  };
}

const CONSOLE_APP = "CONSOLE";

/**
 * Whether a `notification.created` payload is for this console and the
 * estate on screen. The payload names its `app` and `estateId`; the
 * platform forwards only the console's own, so this is a second check for
 * a person who also uses a mobile app or manages another estate.
 */
export function isNotificationForConsole(
  eventData: Record<string, unknown>,
  activeEstateId: string | undefined,
): boolean {
  const { app, estateId } = eventData;
  if (typeof app === "string" && app !== CONSOLE_APP) {
    return false;
  }
  return !(
    typeof estateId === "string" &&
    activeEstateId !== undefined &&
    estateId !== activeEstateId
  );
}

/** Whether a notification belongs under a tab of the panel. */
export function isNotificationInTab(
  notification: ConsoleNotification,
  notificationTab: NotificationTab,
): boolean {
  return notificationTab === "ALL" || notification.category === notificationTab;
}
