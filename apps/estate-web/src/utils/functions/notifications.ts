import { addDaysToDayKey, lagosDayKey, todayDayKey } from "@gatepass/core";
import type {
  ConsoleNotification,
  NotificationTab,
} from "@/api/interfaces/notifications";
import { formatDayAndMonth, formatTime } from "./format";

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

/**
 * Where a notification leads: `data.route` with its parameters filled
 * from the ids beside it (`/incidents/:id` + `incidentId`). `null` when
 * the notification names no page of the console, or an id is missing.
 */
export function notificationPath(
  notification: ConsoleNotification,
): string | null {
  const { route } = notification.data;
  if (typeof route !== "string" || !route.startsWith("/")) {
    return null;
  }
  const idValues = Object.entries(notification.data)
    .filter(
      (dataEntry): dataEntry is [string, string] =>
        dataEntry[0].endsWith("Id") && typeof dataEntry[1] === "string",
    )
    .map(([, idValue]) => idValue);
  let isComplete = true;
  const path = route.replace(ROUTE_PARAMETER, (_, parameterName: string) => {
    const namedValue = notification.data[parameterName];
    const parameterValue =
      typeof namedValue === "string" ? namedValue : idValues[0];
    if (!parameterValue) {
      isComplete = false;
      return "";
    }
    return encodeURIComponent(parameterValue);
  });
  return isComplete ? path : null;
}
