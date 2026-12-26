/** 161 · Notifications panel over the overview (WebNotifications.dc.html) */
import {
  ArrowsRightLeftIcon,
  BanknotesIcon,
  BellIcon,
  ShieldExclamationIcon,
  UsersIcon,
} from "@heroicons/react/24/outline";
import classNames from "classnames";
import {
  type ComponentType,
  type SVGProps,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import type { LiveFeedEventType } from "@/api/live-feed";
import type {
  ConsoleNotification,
  NotificationCategory,
  NotificationTab,
} from "@/api/interfaces/notifications";
import {
  getNotificationsApi,
  markAllNotificationsReadApi,
  markNotificationReadApi,
} from "@/api/notifications";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRequest } from "@/components/hooks/use-request";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import { NotifyError } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { SkeletonRows } from "@/components/ui/skeleton";
import { TextButton, TextLink } from "@/components/ui/text-link";
import AuthContext from "@/context/auth-context";
import LiveCountsContext from "@/context/live-counts-context";
import { isInvalidCursorError } from "@/utils/functions/api-error";
import { track } from "@/utils/functions/track";
import {
  NOTIFICATION_TABS,
  isNotificationInTab,
  isNotificationForConsole,
  notificationFromEvent,
  notificationGroupsOf,
  notificationPath,
  notificationTimeText,
} from "@/utils/functions/notifications";

const PANEL_VALUE = "notifications";
const PREFERENCES_PATH = "/settings/notifications";
const SKELETON_ROWS = 6;

/** A badge count moved: the inbox may have changed too, so it is re-read. */
const INBOX_EVENTS: readonly LiveFeedEventType[] = ["counts.updated"];
/** The member's own inbox grew: the event carries the new row. */
const NEW_NOTIFICATION_EVENTS: readonly LiveFeedEventType[] = [
  "notification.created",
];
/** Cache tag of the inbox (estate SYSTEM_DESIGN section 11). */
const INBOX_TAGS: readonly string[] = ["notifications"];

type TileIcon = ComponentType<SVGProps<SVGSVGElement>>;

const CATEGORY_ICONS: Record<NotificationCategory, TileIcon> = {
  SECURITY: ShieldExclamationIcon,
  GATE: ArrowsRightLeftIcon,
  PEOPLE: UsersIcon,
  MONEY: BanknotesIcon,
  SYSTEM: BellIcon,
};

const CATEGORY_TILE_CLASSES: Record<NotificationCategory, string> = {
  SECURITY: "bg-danger-bg text-danger-fg",
  GATE: "bg-neutral-bg text-content-secondary",
  PEOPLE: "bg-primary-100 text-primary-500",
  MONEY: "bg-primary-100 text-primary-500",
  SYSTEM: "bg-neutral-bg text-content-secondary",
};

/** The first page of a tab; nothing is read while the panel is closed. */
function getFirstPageApi({ category }: { category: NotificationTab | "" }) {
  return getNotificationsApi({ category: category || "ALL", cursor: "" });
}

interface NotificationRowProps {
  notification: ConsoleNotification;
  isUnread: boolean;
  onOpen: () => void;
}

/** Icon tile, title and sentence, the time on the right, a dot while unread. */
const NotificationRow = ({
  notification,
  isUnread,
  onOpen,
}: NotificationRowProps) => {
  const CategoryIcon = CATEGORY_ICONS[notification.category] ?? BellIcon;
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={classNames(
          "flex w-full items-start gap-3 px-6 py-3 text-left hover:bg-line-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus",
          isUnread ? "bg-primary-50" : null,
        )}
      >
        <span
          className={classNames(
            "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded",
            CATEGORY_TILE_CLASSES[notification.category] ??
              CATEGORY_TILE_CLASSES.SYSTEM,
          )}
        >
          <CategoryIcon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-base font-semibold text-content">
            {notification.title}
          </span>
          <span className="mt-0.5 block text-base text-content-secondary">
            {notification.body}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2 pt-0.5">
          <span className="font-figure text-tiny text-content-muted">
            {notificationTimeText(notification)}
          </span>
          {isUnread ? (
            <span className="h-2 w-2 rounded-full bg-danger-fg">
              <span className="sr-only">Unread</span>
            </span>
          ) : null}
        </span>
      </button>
    </li>
  );
};

/**
 * `?panel=notifications`: the member's inbox in a right drawer, 440 px,
 * over the current page. Tabs filter by category, "Mark all read" and
 * opening a row are shown at once and undone if the platform refuses
 * them. A row leads to the page its notification names and closes the
 * panel. While the platform has no inbox (404) the panel says so instead
 * of failing. While the panel is open a new notification
 * (`notification.created` on the live feed) is put on top of the list as
 * it arrives.
 */
const NotificationsPanel = () => {
  const navigate = useNavigate();
  const panel = useOverlay("panel");
  const isOpen = panel.value === PANEL_VALUE;
  const { membership } = AuthContext.useContainer();
  const { unreadNotifications, refreshLiveCounts } =
    LiveCountsContext.useContainer();
  const [category, setCategory] = useState<NotificationTab>("ALL");
  /** Pages after the first, and where the next one starts. */
  const [laterNotifications, setLaterNotifications] = useState<
    ConsoleNotification[]
  >([]);
  const [laterCursor, setLaterCursor] = useState<string | null | undefined>();
  /** Rows that arrived on the live feed since the first page was read. */
  const [liveNotifications, setLiveNotifications] = useState<
    ConsoleNotification[]
  >([]);
  /** Rows shown as read before the platform has confirmed it. */
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(new Set());
  const [isAllRead, setIsAllRead] = useState(false);

  const firstPageRequest = useFetcher(
    getFirstPageApi,
    { category: isOpen ? category : "" },
    ["category"],
    { tags: INBOX_TAGS },
  );
  const laterPageRequest = useRequest(getNotificationsApi);
  const markAllRequest = useRequest(markAllNotificationsReadApi);
  const firstPage = firstPageRequest.response;
  const { error } = firstPageRequest;
  const isNotServed = error?.status === 404;

  // A fresh first page replaces everything read after the one before it.
  useEffect(() => {
    setLaterNotifications([]);
    setLiveNotifications([]);
    setLaterCursor(undefined);
    setReadIds(new Set());
    setIsAllRead(false);
  }, [firstPage]);

  function rereadWhenOpen() {
    // Rows loaded with "Show earlier" are kept: only the top is re-read.
    if (isOpen && !isNotServed && laterNotifications.length === 0) {
      void firstPageRequest.makeRequest();
    }
  }
  useTopic(INBOX_EVENTS, rereadWhenOpen);
  useResync(rereadWhenOpen);

  useTopic(NEW_NOTIFICATION_EVENTS, (liveFeedEvent) => {
    if (!isOpen || isNotServed || error || !firstPage) {
      return;
    }
    if (!isNotificationForConsole(liveFeedEvent.data, membership?.estateId)) {
      return;
    }
    const newNotification = notificationFromEvent(liveFeedEvent.data);
    if (!newNotification) {
      // A payload that cannot be read is answered by reading the inbox.
      rereadWhenOpen();
      return;
    }
    if (!isNotificationInTab(newNotification, category)) {
      return;
    }
    setLiveNotifications((currentNotifications) =>
      currentNotifications.some(
        (notification) => notification.id === newNotification.id,
      )
        ? currentNotifications
        : [newNotification, ...currentNotifications],
    );
  });

  useEffect(() => {
    if (isOpen) {
      track("notifications_opened");
    }
  }, [isOpen]);

  const notifications = useMemo(() => {
    if (error) {
      return [];
    }
    const pageNotifications = [
      ...(firstPage?.items ?? []),
      ...laterNotifications,
    ];
    const pageIds = new Set(
      pageNotifications.map((notification) => notification.id),
    );
    // Newest first: what arrived live sits above what was read as a page.
    return [
      ...liveNotifications.filter(
        (notification) => !pageIds.has(notification.id),
      ),
      ...pageNotifications,
    ];
  }, [error, firstPage, laterNotifications, liveNotifications]);
  /** Unread rows that arrived live and are not in the page's own count. */
  const liveUnreadCount = useMemo(() => {
    const pageIds = new Set(
      (firstPage?.items ?? []).map((notification) => notification.id),
    );
    return liveNotifications.filter(
      (notification) => !notification.readAt && !pageIds.has(notification.id),
    ).length;
  }, [firstPage, liveNotifications]);
  const notificationGroups = useMemo(
    () => notificationGroupsOf(notifications),
    [notifications],
  );
  const nextCursor =
    laterCursor === undefined ? (firstPage?.nextCursor ?? null) : laterCursor;

  function isUnread(notification: ConsoleNotification): boolean {
    return !notification.readAt && !isAllRead && !readIds.has(notification.id);
  }

  const locallyReadCount = notifications.filter(
    (notification) => !notification.readAt && readIds.has(notification.id),
  ).length;
  const unreadCount =
    error || !firstPage
      ? unreadNotifications
      : isAllRead
        ? 0
        : Math.max(firstPage.unread + liveUnreadCount - locallyReadCount, 0);
  const unreadByCategory = firstPage?.unreadByCategory;

  const tabs = NOTIFICATION_TABS.map((notificationTab) => {
    const categoryUnread =
      notificationTab.value === "SECURITY"
        ? unreadByCategory?.security
        : notificationTab.value === "PEOPLE"
          ? unreadByCategory?.people
          : notificationTab.value === "MONEY"
            ? unreadByCategory?.money
            : undefined;
    return {
      ...notificationTab,
      // A tab shows a count only while it has something unread.
      count:
        categoryUnread && !isAllRead && !error ? categoryUnread : undefined,
    };
  });

  async function markAllRead() {
    setIsAllRead(true);
    const [, markError] = await markAllRequest.makeRequest(undefined);
    if (markError) {
      setIsAllRead(false);
      NotifyError(
        markError.status === 404
          ? "Marking notifications as read isn’t available yet."
          : markError.message,
      );
      return;
    }
    track("notifications_marked_read", { category });
    refreshLiveCounts();
  }

  async function markRead(notification: ConsoleNotification) {
    if (!isUnread(notification)) {
      return;
    }
    setReadIds((currentIds) => new Set(currentIds).add(notification.id));
    const [, markError] = await markNotificationReadApi(notification.id);
    if (markError) {
      setReadIds((currentIds) => {
        const remainingIds = new Set(currentIds);
        remainingIds.delete(notification.id);
        return remainingIds;
      });
      return;
    }
    refreshLiveCounts();
  }

  function openNotification(notification: ConsoleNotification) {
    void markRead(notification);
    track("notification_opened", {
      category: notification.category,
      type: notification.type,
    });
    const path = notificationPath(notification);
    if (path) {
      // The new address has no `panel`, so the drawer closes with it.
      navigate(path);
    }
  }

  async function showEarlier() {
    if (!nextCursor) {
      return;
    }
    const [laterPage, laterError] = await laterPageRequest.makeRequest({
      category,
      cursor: nextCursor,
    });
    if (laterError) {
      if (isInvalidCursorError(laterError)) {
        // The cursor is no longer accepted: start again from the first page.
        setLaterNotifications([]);
        setLaterCursor(undefined);
        void firstPageRequest.makeRequest();
        return;
      }
      NotifyError(laterError.message);
      return;
    }
    setLaterNotifications((currentNotifications) => [
      ...currentNotifications,
      ...laterPage.items,
    ]);
    setLaterCursor(laterPage.nextCursor ?? null);
  }

  function panelBody() {
    if (isNotServed) {
      return (
        <EmptyState
          title="Notifications aren’t available here yet"
          description="Emergency alerts still reach you by SMS, and everything that needs you is on the Overview page."
        />
      );
    }
    if (error) {
      return (
        <ErrorState
          message="We couldn’t load your notifications."
          onRetry={() => void firstPageRequest.makeRequest()}
          traceId={error.traceId}
        />
      );
    }
    if (!firstPage) {
      return (
        <div className="px-6 py-4">
          <SkeletonRows rows={SKELETON_ROWS} label="Loading notifications" />
        </div>
      );
    }
    if (notifications.length === 0) {
      return (
        <EmptyState
          icon={BellIcon}
          title="You’re all caught up"
          description={
            category === "ALL"
              ? "New alerts from the gates, people and payments show here."
              : "Nothing in this tab. Look under All for the rest."
          }
        />
      );
    }
    return (
      <>
        {notificationGroups.map((notificationGroup) => (
          <section key={notificationGroup.dayKey}>
            <h3 className="px-6 pb-1.5 pt-4 text-tiny font-semibold uppercase tracking-wide text-content-muted">
              {notificationGroup.label}
            </h3>
            <ul className="divide-y divide-line-soft">
              {notificationGroup.notifications.map((notification) => (
                <NotificationRow
                  key={notification.id}
                  notification={notification}
                  isUnread={isUnread(notification)}
                  onOpen={() => openNotification(notification)}
                />
              ))}
            </ul>
          </section>
        ))}
        {nextCursor ? (
          <div className="flex justify-center px-6 py-4">
            <Button
              variant="outline"
              dimension="md"
              isLoading={laterPageRequest.isLoading}
              onClick={() => void showEarlier()}
            >
              Show earlier
            </Button>
          </div>
        ) : null}
      </>
    );
  }

  return (
    <Drawer
      isOpen={isOpen}
      onClose={panel.close}
      title="Notifications"
      description={
        isNotServed
          ? undefined
          : unreadCount > 0
            ? `${unreadCount} unread`
            : "Nothing unread"
      }
      dimensions="sm"
      footer={
        <TextLink to={PREFERENCES_PATH} className="mr-auto text-base">
          Choose what you’re told about
        </TextLink>
      }
    >
      {/* The drawer pads its body; the rows run edge to edge. */}
      <div className="-mx-6 -my-5">
        {isNotServed ? null : (
          <div className="flex items-center justify-between gap-3 border-b border-line-soft px-6 py-3">
            <SegmentedTabs
              label="Notifications by kind"
              tabs={tabs}
              value={category}
              onChange={setCategory}
            />
            <TextButton
              className="text-base"
              disabled={unreadCount === 0 || markAllRequest.isLoading}
              onClick={() => void markAllRead()}
            >
              Mark all read
            </TextButton>
          </div>
        )}
        {panelBody()}
      </div>
    </Drawer>
  );
};

export default NotificationsPanel;
