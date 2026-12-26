/** 178 · Shift roster (WebShifts.dc.html) */
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  DocumentDuplicateIcon,
  ExclamationTriangleIcon,
  InformationCircleIcon,
} from "@heroicons/react/24/outline";
import {
  addDaysToDayKey,
  addMonthsToDayKey,
  formatDayAndDate,
  lagosDayKey,
  plural,
  todayDayKey,
} from "@gatepass/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type { Roster as RosterWeek } from "@/api/interfaces/roster";
import type { LiveFeedEventType } from "@/api/live-feed";
import { getRosterApi, publishRosterApi } from "@/api/roster";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useListState } from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRequest } from "@/components/hooks/use-request";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import PageHeader from "@/components/layout/page-header";
import AssignShiftDrawer from "@/components/roster/assign-shift-drawer";
import CopyWeekDialog from "@/components/roster/copy-week-dialog";
import PublishChangesModal, {
  type PublishedChanges,
} from "@/components/roster/publish-changes-modal";
import RosterGrid from "@/components/roster/roster-grid";
import RosterHoursStrip from "@/components/roster/roster-hours-strip";
import RosterMonth from "@/components/roster/roster-month";
import {
  NotifyError,
  NotifySuccessWithAction,
  NotifyWarning,
} from "@/components/toast/toast";
import { Banner } from "@/components/ui/banner";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterChipMenu } from "@/components/ui/filter-chip-menu";
import IconButton from "@/components/ui/icon-button";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { Tooltip } from "@/components/ui/tooltip";
import LiveCountsContext from "@/context/live-counts-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatFullMonthAndYear } from "@/utils/functions/format";
import {
  DAYS_PER_WEEK,
  findRosterSlot,
  gatePhrase,
  isRosterUnassigned,
  isSlotAssignable,
  isSlotChangeable,
  midMonthDayOf,
  mondayOf,
  monthOfWeek,
  noonOf,
  rosterRowsOf,
  shortClock,
  weekDaysOf,
  weekRangeLabel,
  weekStartOf,
} from "@/utils/functions/roster";
import { RefetchHairline } from "@/components/ui/refetch-hairline";
import { track } from "@/utils/functions/track";

type RosterView = "WEEK" | "MONTH";

const ALL_GATES = "";
/** `week` empty is the current week, so the plain address always opens today. */
const CURRENT_WEEK = "";
const ROSTER_VIEWS: readonly RosterView[] = ["WEEK", "MONTH"];
const LIST_DEFAULTS = {
  week: CURRENT_WEEK,
  gateId: ALL_GATES,
  view: "WEEK" as RosterView,
};
/** `gateId` filters the rows here: closing an overlay leaves it alone. */
const KEPT_FILTERS = ["gateId"] as const;

const COPY_WEEK_MODAL = "copy-week";
const CHANGES_MODAL = "changes";
/** The guard the gap banner suggested, preselected in the drawer. */
const SUGGESTED_GUARD_PARAMETER = "guardId";

const VIEW_OPTIONS: { value: RosterView; label: string }[] = [
  { value: "WEEK", label: "Week" },
  { value: "MONTH", label: "Month" },
];

const ROSTER_EVENTS: readonly LiveFeedEventType[] = ["roster.gap"];
/** How long "View changes" stays on the published toast. */
const PUBLISHED_TOAST_MILLISECONDS = 8000;
const SKELETON_ROWS = 6;

/** What the page reads as before the platform serves the roster (404). */
const EMPTY_ROSTER: RosterWeek = {
  gates: [],
  unpublishedChanges: 0,
  publication: { state: "DRAFT", unpublishedChanges: 0 },
  gaps: [],
  hours: [],
};

/**
 * The week's roster, written only here: a row per gate and shift pattern,
 * a tile per day. Every assignment is a draft, counted in the amber chip,
 * until "Publish roster" texts the guards whose shifts changed. An empty
 * slot today raises the gap banner with the guard the platform suggests.
 * Week, gate and view live in the address bar; the assign drawer, the
 * copy confirmation and "View changes" are states of this page.
 */
const Roster = () => {
  const { refreshLiveCounts } = LiveCountsContext.useContainer();
  const [searchParameters, setSearchParameters] = useSearchParams();
  const modal = useOverlay("modal", { keptParameters: KEPT_FILTERS });
  const assignDrawer = useOverlay("assign", { keptParameters: KEPT_FILTERS });
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { view: ROSTER_VIEWS },
  });
  const { gateId, view } = listState.filters;
  const today = todayDayKey();
  const weekStart = weekStartOf(listState.filters.week);
  const weekDays = useMemo(() => weekDaysOf(weekStart), [weekStart]);
  const isMonthView = view === "MONTH";
  // The month shown is the one the week in the address bar belongs to.
  const month = monthOfWeek(weekStart);
  /** The publish just made; in memory only, so a reload reads it back. */
  const [publishedChanges, setPublishedChanges] =
    useState<PublishedChanges | null>(null);

  const rosterRequest = useFetcher(getRosterApi, { weekStart });
  const publishRequest = useRequest(publishRosterApi);
  const { error } = rosterRequest;
  const isNotServed = error?.status === 404;
  // After a failed request the grid on screen belongs to an earlier one.
  const roster = isNotServed
    ? EMPTY_ROSTER
    : error
      ? undefined
      : rosterRequest.response;

  useTopic(ROSTER_EVENTS, () => void rosterRequest.makeRequest());
  useResync(() => void rosterRequest.makeRequest());

  // The toast outlives the render that showed it: it opens the modal of now.
  const latestOpenModal = useRef(modal.open);
  latestOpenModal.current = modal.open;

  const rosterRows = useMemo(
    () => (roster ? rosterRowsOf(roster, weekStart, gateId) : []),
    [roster, weekStart, gateId],
  );
  const gateOptions = useMemo(
    () => [
      { value: ALL_GATES, label: "All gates" },
      ...(roster?.gates ?? []).map((gateRows) => ({
        value: gateRows.gate.id,
        label: gateRows.gate.name,
      })),
    ],
    [roster],
  );

  const openedSlot = findRosterSlot(roster, assignDrawer.value);
  const isOpenedSlotUsable =
    openedSlot !== null &&
    (isSlotAssignable(openedSlot.slot) || isSlotChangeable(openedSlot.slot));
  // A link to a slot that is gone, closed or already worked opens nothing.
  const closeAssignDrawer = assignDrawer.close;
  useEffect(() => {
    if (assignDrawer.value !== null && roster && !isOpenedSlotUsable) {
      closeAssignDrawer();
    }
  }, [assignDrawer.value, roster, isOpenedSlotUsable, closeAssignDrawer]);

  function showWeek(shownWeekStart: string) {
    setPublishedChanges(null);
    listState.setFilter(
      "week",
      shownWeekStart === mondayOf(today) ? CURRENT_WEEK : shownWeekStart,
    );
  }

  /** Month view: the same day of the month before or after. */
  function showMonth(monthCount: number) {
    showWeek(mondayOf(addMonthsToDayKey(midMonthDayOf(month), monthCount)));
  }

  /** A day of the month calendar: its week, in the week view. */
  function showWeekOf(dayKey: string) {
    setPublishedChanges(null);
    setSearchParameters((currentParameters) => {
      const nextParameters = new URLSearchParams(currentParameters);
      const shownWeekStart = mondayOf(dayKey);
      if (shownWeekStart === mondayOf(today)) {
        nextParameters.delete("week");
      } else {
        nextParameters.set("week", shownWeekStart);
      }
      nextParameters.delete("view");
      return nextParameters;
    });
  }

  function refreshRoster() {
    void rosterRequest.makeRequest();
    refreshLiveCounts();
  }

  async function publishRoster() {
    const [publishResponse, publishError] =
      await publishRequest.makeRequest(weekStart);
    if (publishError) {
      if (publishError.code === "ROSTER_NOTHING_TO_PUBLISH") {
        NotifyWarning("Nothing to publish");
        void rosterRequest.makeRequest();
        return;
      }
      NotifyError(
        isAccessDeniedError(publishError)
          ? NO_PERMISSION_MESSAGE
          : publishError.status === 404
            ? "Publishing the roster isn’t available yet."
            : publishError.message,
      );
      return;
    }
    track("roster_published", {
      changes: publishResponse.changes.length,
      guardsNotified: publishResponse.guardsNotified,
    });
    setPublishedChanges(publishResponse);
    NotifySuccessWithAction(
      `Roster published · ${plural(publishResponse.guardsNotified, "guard")} notified by text`,
      {
        label: "View changes",
        onSelect: () => latestOpenModal.current(CHANGES_MODAL),
      },
      PUBLISHED_TOAST_MILLISECONDS,
    );
    refreshRoster();
  }

  const unpublishedChanges =
    roster?.publication.unpublishedChanges ?? roster?.unpublishedChanges ?? 0;
  const hasDrafts = unpublishedChanges > 0;
  const isPublished = roster?.publication.state === "PUBLISHED" && !hasDrafts;
  const hasNoShifts =
    roster !== undefined &&
    roster.gates.length > 0 &&
    isRosterUnassigned(roster);

  // The soonest gap among the gates shown.
  const shownGap =
    hasNoShifts || view !== "WEEK"
      ? undefined
      : roster?.gaps.find(
          (rosterGap) => gateId === ALL_GATES || rosterGap.gateId === gateId,
        );
  const gapGateName = shownGap
    ? (roster?.gates.find((gateRows) => gateRows.gate.id === shownGap.gateId)
        ?.gate.name ?? "")
    : "";
  const gapDay = shownGap ? lagosDayKey(shownGap.startsAt) : "";
  const suggestedGuard = shownGap?.suggestedGuard ?? null;

  const publishButton = (
    <Button
      variant="primary"
      dimension="md"
      isLoading={publishRequest.isLoading}
      disabled={!hasDrafts}
      onClick={() => void publishRoster()}
    >
      Publish roster
    </Button>
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Shift roster"
        subtitle="Set here only. Guards see their shift when they sign in on the gate phone."
        actions={
          // The month is read only: copying and publishing act on a week.
          isMonthView ? undefined : (
            <>
              <Button
                variant="outline"
                dimension="md"
                disabled={roster === undefined || roster.gates.length === 0}
                onClick={() => modal.open(COPY_WEEK_MODAL)}
                leftSlot={() => (
                  <DocumentDuplicateIcon
                    className="h-4 w-4"
                    aria-hidden="true"
                  />
                )}
              >
                Copy last week
              </Button>
              {roster !== undefined && !hasDrafts ? (
                <Tooltip text="Nothing to publish" placement="bottom">
                  {publishButton}
                </Tooltip>
              ) : (
                publishButton
              )}
            </>
          )
        }
      />

      {hasNoShifts && view === "WEEK" ? (
        <Banner
          tone="info"
          icon={InformationCircleIcon}
          action={
            <Button
              variant="outline"
              dimension="md"
              onClick={() => modal.open(COPY_WEEK_MODAL)}
            >
              Copy last week
            </Button>
          }
        >
          No shifts yet for this week.
        </Banner>
      ) : null}

      {shownGap ? (
        <Banner
          tone="warning"
          icon={ExclamationTriangleIcon}
          action={
            <Button
              variant="outline"
              dimension="md"
              onClick={() =>
                assignDrawer.open(
                  shownGap.shiftId,
                  suggestedGuard
                    ? { [SUGGESTED_GUARD_PARAMETER]: suggestedGuard.id }
                    : {},
                )
              }
            >
              {suggestedGuard ? `Assign ${suggestedGuard.firstName}` : "Assign"}
            </Button>
          }
        >
          <strong className="font-semibold">
            {gapDay === today ? "Today" : formatDayAndDate(shownGap.startsAt)}:
          </strong>{" "}
          {gatePhrase(gapGateName)} has no guard from{" "}
          {shortClock(shownGap.startsAt)}.
          {suggestedGuard ? ` ${suggestedGuard.firstName} is free.` : ""}
        </Banner>
      ) : null}

      <Card isPadded={false}>
        <div className="flex flex-wrap items-center gap-3 px-5 py-4">
          <div className="flex items-center gap-2">
            <IconButton
              variant="outline"
              aria-label={isMonthView ? "Previous month" : "Previous week"}
              onClick={() =>
                isMonthView
                  ? showMonth(-1)
                  : showWeek(addDaysToDayKey(weekStart, -DAYS_PER_WEEK))
              }
            >
              <ChevronLeftIcon className="h-4 w-4" aria-hidden="true" />
            </IconButton>
            <p
              className="min-w-[132px] text-center font-figure text-base font-semibold tabular-nums text-content"
              aria-live="polite"
            >
              {isMonthView
                ? formatFullMonthAndYear(noonOf(midMonthDayOf(month)))
                : weekRangeLabel(weekStart)}
            </p>
            <IconButton
              variant="outline"
              aria-label={isMonthView ? "Next month" : "Next week"}
              onClick={() =>
                isMonthView
                  ? showMonth(1)
                  : showWeek(addDaysToDayKey(weekStart, DAYS_PER_WEEK))
              }
            >
              <ChevronRightIcon className="h-4 w-4" aria-hidden="true" />
            </IconButton>
          </div>
          {isMonthView ? null : hasDrafts ? (
            <StatusBadge
              status="DRAFT"
              tone="warning"
              label={`${plural(unpublishedChanges, "change")} not published`}
            />
          ) : isPublished ? (
            <StatusBadge
              status="PUBLISHED"
              tone="success"
              label="Published · guards notified"
            />
          ) : null}
          <div className="ml-auto flex items-center gap-2">
            <FilterChipMenu
              label="Gate"
              value={gateId}
              onChange={(chosenGateId) =>
                listState.setFilter("gateId", chosenGateId)
              }
              options={gateOptions}
              menuAlignment="right"
            />
            <SegmentedControl
              label="Roster view"
              options={VIEW_OPTIONS}
              value={view}
              onChange={(chosenView) => listState.setFilter("view", chosenView)}
            />
          </div>
        </div>

        {isMonthView ? (
          <RosterMonth
            month={month}
            gateId={gateId}
            onShowDay={showWeekOf}
            onBackToWeek={() => listState.setFilter("view", "WEEK")}
          />
        ) : error && !isNotServed ? (
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the roster."
            }
            onRetry={() => void rosterRequest.makeRequest()}
            traceId={error.traceId}
          />
        ) : roster === undefined ? (
          <div role="status" className="space-y-1.5 px-5 pb-5">
            <span className="sr-only">Loading the roster</span>
            {Array.from({ length: SKELETON_ROWS }, (_, rowNumber) => (
              <Skeleton key={rowNumber} className="h-[50px] w-full" />
            ))}
          </div>
        ) : roster.gates.length === 0 ? (
          <EmptyState
            title="No shifts to show"
            description="Add the estate’s gates and their shifts in Settings, then set the roster here."
          />
        ) : rosterRows.length === 0 ? (
          <EmptyState
            title="No shifts at this gate"
            description="This gate has no shifts in the week shown."
            action={
              <Button
                variant="outline"
                dimension="md"
                onClick={() => listState.setFilter("gateId", ALL_GATES)}
              >
                Show all gates
              </Button>
            }
          />
        ) : (
          <>
            <div
              aria-busy={rosterRequest.isLoading}
              className={
                rosterRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={rosterRequest.isLoading} />
              <RosterGrid
                rosterRows={rosterRows}
                weekDays={weekDays}
                today={today}
                selectedShiftId={assignDrawer.value}
                onOpenSlot={(shiftId) => assignDrawer.open(shiftId)}
              />
            </div>
            <RosterHoursStrip rosterHours={roster.hours} />
          </>
        )}
      </Card>

      <AssignShiftDrawer
        isOpen={assignDrawer.value !== null}
        locatedSlot={isOpenedSlotUsable ? openedSlot : null}
        suggestedGuardId={searchParameters.get(SUGGESTED_GUARD_PARAMETER)}
        rosterHours={roster?.hours ?? []}
        onClose={assignDrawer.close}
        onSaved={() => {
          assignDrawer.close();
          refreshRoster();
        }}
      />
      <CopyWeekDialog
        isOpen={modal.value === COPY_WEEK_MODAL}
        weekStart={weekStart}
        onClose={modal.close}
        onCopied={refreshRoster}
      />
      <PublishChangesModal
        isOpen={modal.value === CHANGES_MODAL}
        publishedChanges={publishedChanges}
        lastPublicationId={roster?.publication.lastPublicationId ?? null}
        onClose={modal.close}
      />
    </div>
  );
};

export default Roster;
