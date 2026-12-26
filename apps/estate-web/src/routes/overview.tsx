/** 160 · Good afternoon, Funmi — Overview dashboard (WebOverview.dc.html) */
import { ArrowDownTrayIcon, PlusIcon } from "@heroicons/react/24/outline";
import { greetingForTimeOfDay, todayDayKey } from "@gatepass/core";
import { useEffect, useMemo, useRef } from "react";
import { IS_DESIGN_PREVIEW } from "@/api/design-preview";
import type { LiveFeedEventType } from "@/api/live-feed";
import type { Overview, OverviewRange } from "@/api/interfaces/overview";
import { getOverviewApi } from "@/api/overview";
import Can from "@/components/guards/can";
import { useExportJob } from "@/components/hooks/use-export-job";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useListState } from "@/components/hooks/use-list-state";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import PageHeader from "@/components/layout/page-header";
import AttentionCard from "@/components/overview/attention-card";
import CollectionsCard from "@/components/overview/collections-card";
import EntriesByHourCard from "@/components/overview/entries-by-hour-card";
import GatesCard from "@/components/overview/gates-card";
import KpiStrip, { KpiStripSkeleton } from "@/components/overview/kpi-strip";
import LiveActivityCard from "@/components/overview/live-activity-card";
import SetupStrip from "@/components/overview/setup-strip";
import SessionStatePreview from "@/components/placeholder/session-state-preview";
import EmergencyBanner from "@/components/shell/emergency-banner";
import Button from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import AuthContext from "@/context/auth-context";
import RealtimeContext from "@/context/realtime-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatLongDay, formatLongWeekday } from "@/utils/functions/format";
import { track } from "@/utils/functions/track";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["overview"];

const OVERVIEW_RANGES: readonly OverviewRange[] = ["TODAY", "D7", "D30"];
const LIST_DEFAULTS = { range: "TODAY" as OverviewRange };

/** Realtime events that change something the dashboard draws. */
const DASHBOARD_EVENTS: readonly LiveFeedEventType[] = [
  "gate.event",
  "visit.updated",
  "gate_device.status",
  "incident.raised",
  "incident.updated",
  "incident.closed",
  "sos.raised",
  "sos.recipient_updated",
  "enrolment.completed",
  "roster.gap",
  "landlord.joined",
  "levy.line_paid",
  "levy.complete",
];
/** Events that arrive together are answered by one read. */
const REFRESH_SETTLE_MILLISECONDS = 600;

/**
 * The manager's home: the open emergency alert, today's figures, the
 * entries chart, what needs attention, the latest activity, the gates and
 * the collections. One read fills the page; the platform leaves out the
 * cards a role may not see, and the page draws only what it is given. A
 * realtime event that touches the dashboard asks for a fresh read, as
 * does every reconnect. The chart range lives in the address bar.
 */
const OverviewPage = () => {
  const { user, can } = AuthContext.useContainer();
  const { isReconnecting } = RealtimeContext.useContainer();
  const exportJob = useExportJob();
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { range: OVERVIEW_RANGES },
  });
  const { range } = listState.filters;

  const overviewRequest = useFetcher(getOverviewApi, { range }, [], {
    tags: LIST_CACHE_TAGS,
  });
  const { error } = overviewRequest;
  const refreshOverview = overviewRequest.makeRequest;

  const refreshTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);
  useTopic(DASHBOARD_EVENTS, () => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(
      () => void refreshOverview(),
      REFRESH_SETTLE_MILLISECONDS,
    );
  });
  useResync(() => void refreshOverview());

  const canSeeGates = can("GATES");
  const canSeeMoney = can("MONEY");
  /*
   * A platform that does not serve the dashboard yet answers 404: the page
   * then reads as a new estate's, with nothing counted and nothing to do.
   */
  const emptyOverview = useMemo(
    (): Overview => ({
      greetingSubtitle: "",
      attention: [],
      ...(canSeeGates
        ? {
            insideNow: { total: 0, visitors: 0, staff: 0, deliveries: 0 },
            entriesToday: { count: 0, changePct: 0, turnedAway: 0, walkIns: 0 },
            openIncidents: { count: 0, urgent: 0 },
            entriesSeries: [],
            liveActivity: [],
            gates: [],
          }
        : {}),
      ...(canSeeMoney ? { collections: [] } : {}),
    }),
    [canSeeGates, canSeeMoney],
  );
  const isNotServed = error?.status === 404;
  const overview = isNotServed ? emptyOverview : overviewRequest.response;

  const now = new Date();
  const greeting = `${greetingForTimeOfDay(now)}${user ? `, ${user.firstName}` : ""}`;
  // The platform's line already names the day ("Friday 25 December · …").
  const subtitle = overview?.greetingSubtitle || formatLongDay(now);

  function exportDayReport() {
    void exportJob.start({
      kind: "DAY_REPORT",
      format: "PDF",
      params: { date: todayDayKey() },
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title={greeting}
        subtitle={subtitle}
        actions={
          <>
            <Can area="GATES">
              <Button
                variant="outline"
                dimension="md"
                isLoading={exportJob.isExporting}
                onClick={exportDayReport}
                leftSlot={() => (
                  <ArrowDownTrayIcon className="h-4 w-4" aria-hidden="true" />
                )}
              >
                Export day report
              </Button>
            </Can>
            <ButtonLink
              to="/announcements"
              variant="primary"
              dimension="md"
              leftSlot={() => (
                <PlusIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              New announcement
            </ButtonLink>
          </>
        }
      />

      <SetupStrip />

      {error && !isNotServed && !overview ? (
        <Card isPadded={false}>
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load this. Try again."
            }
            onRetry={() => void refreshOverview()}
            traceId={error.traceId}
          />
        </Card>
      ) : overview === undefined ? (
        <>
          <KpiStripSkeleton />
          <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
            <Card>
              <SkeletonRows rows={6} label="Loading the entries chart" />
            </Card>
            <Card>
              <SkeletonRows rows={4} label="Loading what needs attention" />
            </Card>
          </div>
        </>
      ) : (
        <>
          {canSeeGates
            ? (overview.emergencies ?? []).map((emergency) => (
                <EmergencyBanner
                  key={emergency.incidentId}
                  emergency={emergency}
                />
              ))
            : null}

          <KpiStrip
            overview={overview}
            comparedWeekday={formatLongWeekday(now)}
          />

          <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
            {overview.entriesSeries ? (
              <EntriesByHourCard
                overview={overview}
                range={range}
                onRangeChange={(chosenRange) => {
                  track("overview_range_changed", { range: chosenRange });
                  listState.setFilter("range", chosenRange);
                }}
                isRefreshing={overviewRequest.isLoading}
              />
            ) : null}
            <AttentionCard attentionItems={overview.attention} />
          </div>

          {/* A card the platform leaves out does not leave a hole in the row. */}
          <div
            className={
              overview.liveActivity && overview.gates && overview.collections
                ? "grid gap-5 lg:grid-cols-[1.25fr_1fr_1fr]"
                : "grid gap-5 lg:grid-cols-[1.25fr_1fr]"
            }
          >
            {overview.liveActivity ? (
              <LiveActivityCard
                activityItems={overview.liveActivity}
                isReconnecting={isReconnecting}
              />
            ) : null}
            {overview.gates ? <GatesCard gates={overview.gates} /> : null}
            {overview.collections ? (
              <CollectionsCard
                collections={overview.collections}
                nextReminderOn={overview.nextReminderOn ?? null}
              />
            ) : null}
          </div>
        </>
      )}

      {IS_DESIGN_PREVIEW ? <SessionStatePreview /> : null}
    </div>
  );
};

export default OverviewPage;
