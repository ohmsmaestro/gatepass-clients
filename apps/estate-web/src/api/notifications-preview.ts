import type {
  ConsoleNotification,
  NotificationListResponse,
  NotificationQuery,
} from "@/api/interfaces/notifications";

/**
 * Sample inbox of 161 · Notifications panel, for the design preview. The
 * times are counted back from now so the "TODAY" and "YESTERDAY" groups
 * always have rows.
 */
const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 24 * 60;

function minutesAgo(minutes: number): string {
  return new Date(Date.now() - minutes * MILLISECONDS_PER_MINUTE).toISOString();
}

let previewInbox: ConsoleNotification[] = [
  {
    id: "0193f2a0-0000-7000-8000-000000000110",
    type: "INCIDENT_RAISED",
    category: "SECURITY",
    title: "Refused ID at Gate 1",
    body: "Musa logged INC-0412: a visitor for House 12 refused to show ID.",
    data: {
      route: "/incidents/:id",
      // INC-0412 of the sample incidents (`incidents-preview.ts`).
      incidentId: "00000000-0000-4000-8000-00001d000412",
    },
    readAt: null,
    createdAt: minutesAgo(14),
  },
  {
    id: "0193f2a0-0000-7000-8000-000000000111",
    type: "WATCHLIST_MATCH",
    category: "SECURITY",
    title: "Watchlist match at Gate 2",
    body: "A plate on the watchlist was stopped at Gate 2.",
    data: { route: "/watchlist" },
    readAt: null,
    createdAt: minutesAgo(52),
  },
  {
    id: "0193f2a0-0000-7000-8000-000000000112",
    type: "ROSTER_GAP",
    category: "SECURITY",
    title: "Gate 1 has no guard tonight",
    body: "Nobody is rostered at Gate 1 from 7 pm.",
    data: { route: "/roster" },
    readAt: null,
    createdAt: minutesAgo(95),
  },
  {
    id: "0193f2a0-0000-7000-8000-000000000113",
    type: "LANDLORD_JOINED",
    category: "PEOPLE",
    title: "Emeka Okafor joined",
    body: "The landlord of House 12 accepted the invite.",
    data: { route: "/landlords" },
    readAt: null,
    createdAt: minutesAgo(180),
  },
  {
    id: "0193f2a0-0000-7000-8000-000000000114",
    type: "LEVY_PAYMENT_RECEIVED",
    category: "MONEY",
    title: "Service charge payments came in",
    body: "6 households paid the December service charge.",
    data: { route: "/levies" },
    readAt: minutesAgo(MINUTES_PER_DAY),
    createdAt: minutesAgo(MINUTES_PER_DAY + 120),
  },
  {
    id: "0193f2a0-0000-7000-8000-000000000115",
    type: "ANNOUNCEMENT_SENT",
    category: "PEOPLE",
    title: "Announcement sent",
    body: "“Water supply maintenance” reached 142 residents.",
    data: { route: "/announcements" },
    readAt: minutesAgo(2 * MINUTES_PER_DAY),
    createdAt: minutesAgo(3 * MINUTES_PER_DAY),
  },
];

function unreadCountOf(category: ConsoleNotification["category"]): number {
  return previewInbox.filter(
    (previewNotification) =>
      previewNotification.category === category && !previewNotification.readAt,
  ).length;
}

export function previewNotifications({
  category,
}: NotificationQuery): NotificationListResponse {
  return {
    items: previewInbox.filter(
      (previewNotification) =>
        category === "ALL" || previewNotification.category === category,
    ),
    unread: previewInbox.filter(
      (previewNotification) => !previewNotification.readAt,
    ).length,
    unreadByCategory: {
      security: unreadCountOf("SECURITY"),
      people: unreadCountOf("PEOPLE"),
      money: unreadCountOf("MONEY"),
    },
    nextCursor: null,
  };
}

export function previewMarkAllNotificationsRead() {
  const readAt = new Date().toISOString();
  previewInbox = previewInbox.map((previewNotification) => ({
    ...previewNotification,
    readAt: previewNotification.readAt ?? readAt,
  }));
}

export function previewMarkNotificationRead(notificationId: string) {
  const readAt = new Date().toISOString();
  previewInbox = previewInbox.map((previewNotification) =>
    previewNotification.id === notificationId
      ? { ...previewNotification, readAt: previewNotification.readAt ?? readAt }
      : previewNotification,
  );
}
