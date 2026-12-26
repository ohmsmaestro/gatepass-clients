/** 165 · Gate activity — visit detail (WebVisitDetail.dc.html) */
import { NoSymbolIcon, PhoneIcon } from "@heroicons/react/24/outline";
import { formatDuration, plural } from "@gatepass/core";
import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { getVisitApi } from "@/api/gate";
import type { VisitDetail, VisitPass } from "@/api/interfaces/gate";
import type { LiveFeedEventType } from "@/api/live-feed";
import { useCan } from "@/components/hooks/use-can";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useTopic } from "@/components/hooks/use-topic";
import { Avatar } from "@/components/ui/avatar";
import Button from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Drawer } from "@/components/ui/drawer";
import GatePhoto from "./gate-photo";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import {
  type KeyValueItem,
  KeyValueList,
} from "@/components/ui/key-value-list";
import { SkeletonRows } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextLink } from "@/components/ui/text-link";
import { Timeline } from "@/components/ui/timeline";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import {
  formatDayAndMonth,
  formatRelativeDay,
  formatSixDigitCode,
  formatTime,
  formatTimeRange,
  lagosDayKey,
} from "@/utils/functions/format";
import {
  formatCheckTime,
  gateAvatarTone,
  toneOf,
  visitCategoryLabel,
} from "@/utils/functions/gate";
import type { BadgeContent } from "@/utils/functions/people";
import { track } from "@/utils/functions/track";

interface VisitDrawerProps {
  /** The visit in `?visit=`; `null` while the drawer is closed. */
  visitId: string | null;
  onClose: () => void;
}

const VISIT_EVENTS: readonly LiveFeedEventType[] = ["visit.updated"];

const PASS_TYPE_LABELS: Record<VisitPass["type"], string> = {
  GUEST: "Guest pass",
  DELIVERY: "Delivery pass",
  STAFF: "Staff pass",
  EVENT: "Event pass",
};

/** 4 → "4th", 1 → "1st", 22 → "22nd". */
function ordinal(count: number): string {
  const lastTwoDigits = count % 100;
  if (lastTwoDigits >= 11 && lastTwoDigits <= 13) {
    return `${count}th`;
  }
  const suffixes: Record<number, string> = { 1: "st", 2: "nd", 3: "rd" };
  return `${count}${suffixes[count % 10] ?? "th"}`;
}

/** "Inside · 38 min" (green), "Overstayed · 2 h 35 min" (amber) or "Left" (grey). */
function visitBadge(visit: VisitDetail): BadgeContent {
  if (visit.status === "LEFT") {
    return { label: "Left", tone: "neutral" };
  }
  // The time inside is the platform's figure, never worked out here.
  const timeInside =
    visit.stayedMinutes === undefined
      ? ""
      : ` · ${formatDuration(visit.stayedMinutes)}`;
  return visit.overstayed
    ? { label: `Overstayed${timeInside}`, tone: "warning", hasDot: true }
    : { label: `Inside${timeInside}`, tone: "success", hasDot: true };
}

/** "Guest pass · House 12" under the drawer's title; a walk-in has no pass. */
function drawerDescription(visit: VisitDetail): string {
  const passLabel = visit.pass
    ? PASS_TYPE_LABELS[visit.pass.type]
    : visitCategoryLabel(visit.category);
  return `${passLabel} · ${visit.host.unitLabel}`;
}

/** "Today 2:00 – 6:00 pm", or both ends dated when the pass spans days. */
function validityLabel(pass: VisitPass): string {
  if (lagosDayKey(pass.validFrom) === lagosDayKey(pass.validUntil)) {
    return `${formatRelativeDay(pass.validFrom)} ${formatTimeRange(pass.validFrom, pass.validUntil)}`;
  }
  return `${formatDayAndMonth(pass.validFrom)}, ${formatTime(pass.validFrom)} – ${formatDayAndMonth(pass.validUntil)}, ${formatTime(pass.validUntil)}`;
}

function detailRows(
  visit: VisitDetail,
  canOpenResident: boolean,
): KeyValueItem[] {
  const { host, pass, checkIn, vehicle } = visit;
  const vehicleText = [vehicle?.plate, vehicle?.description]
    .filter(Boolean)
    .join(" · ");
  return [
    {
      label: "Host",
      value: (
        <span className="flex items-center justify-end gap-2">
          <Avatar name={host.name} dimension="xs" />
          <span>
            {canOpenResident ? (
              <TextLink to={`/residents/${encodeURIComponent(host.tenancyId)}`}>
                {host.name}
              </TextLink>
            ) : (
              host.name
            )}
            <span className="block text-sm font-normal text-content-secondary">
              {host.role} · {host.unitLabel}
            </span>
          </span>
        </span>
      ),
    },
    {
      label: "Pass",
      value: pass ? (
        <>
          <strong className="font-figure font-semibold tabular-nums">
            {formatSixDigitCode(pass.gateCode)}
          </strong>
          <span className="font-normal text-content-secondary">
            {" "}
            · {pass.type.toLowerCase()} ·{" "}
            {pass.entryRule === "SINGLE" ? "single entry" : "many entries"}
          </span>
        </>
      ) : (
        "No pass · walk-in"
      ),
    },
    ...(pass ? [{ label: "Valid", value: validityLabel(pass) }] : []),
    {
      label: "Checked in",
      value: `${formatTime(checkIn.at)} · ${checkIn.gate} · ${checkIn.guard}`,
    },
    ...(visit.status === "LEFT" && visit.stayedMinutes !== undefined
      ? [{ label: "Stayed", value: formatDuration(visit.stayedMinutes) }]
      : []),
    { label: "Vehicle", value: vehicleText || "On foot" },
    {
      label: "How it was checked",
      value: `${visit.verifiedMode === "OFFLINE" ? "Offline" : "Online"} · ${formatCheckTime(visit.verifyMs)}`,
    },
  ];
}

/**
 * `/gate-activity?visit=:visitId`: one visit over the gate log, its row
 * still highlighted. Who came and for whom, the gate photo, the pass and
 * how it was checked, and what happened in order. Read-only; the only
 * ways out are the watchlist form (prefilled from this visit), a call to
 * the host and "Done". A realtime update of this visit reads it again.
 */
const VisitDrawer = ({ visitId, onClose }: VisitDrawerProps) => {
  const navigate = useNavigate();
  const canOpenResident = useCan("PEOPLE");
  const visitRequest = useFetcher(getVisitApi, { visitId: visitId ?? "" }, [
    "visitId",
  ]);
  const { error } = visitRequest;
  // A visit read for an earlier `?visit=` is not this one.
  const visit =
    visitRequest.response?.id === visitId ? visitRequest.response : undefined;

  useTopic(VISIT_EVENTS, (liveFeedEvent) => {
    if (visitId && liveFeedEvent.data.visitId === visitId) {
      void visitRequest.makeRequest();
    }
  });

  const isVisitOpen = visitId !== null;
  useEffect(() => {
    if (isVisitOpen) {
      track("visit_opened");
    }
  }, [isVisitOpen, visitId]);

  const badge = visit ? visitBadge(visit) : null;

  return (
    <Drawer
      isOpen={visitId !== null}
      onClose={onClose}
      title="Visit details"
      description={visit ? drawerDescription(visit) : undefined}
      footer={
        <>
          {visit ? (
            <Button
              variant="outline"
              dimension="md"
              className="mr-auto text-danger-fg"
              onClick={() =>
                navigate(
                  `/watchlist?modal=add&visitId=${encodeURIComponent(visit.id)}`,
                )
              }
              leftSlot={() => (
                <NoSymbolIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Add to watchlist
            </Button>
          ) : null}
          {visit?.host.phone ? (
            <ButtonLink
              to={`tel:${visit.host.phone}`}
              variant="outline"
              dimension="md"
              leftSlot={() => (
                <PhoneIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Call host
            </ButtonLink>
          ) : null}
          <Button variant="primary" dimension="md" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      {error && !visit ? (
        error.status === 404 ? (
          <EmptyState
            title="This visit can’t be found"
            description="It may be older than the estate keeps visits for."
          />
        ) : (
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load this visit."
            }
            onRetry={() => void visitRequest.makeRequest()}
            traceId={error.traceId}
          />
        )
      ) : !visit || !badge ? (
        <SkeletonRows rows={8} label="Loading the visit" />
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <Avatar
              name={visit.visitor}
              dimension="xl"
              className="!h-[52px] !w-[52px] !text-md"
              tone={gateAvatarTone({
                statusKind: visit.overstayed ? "OVERSTAYED" : "INSIDE",
                category: visit.category,
              })}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[16px] font-semibold leading-6 text-content">
                {visit.visitor}
              </p>
              <p className="text-sm text-content-secondary">
                {visitCategoryLabel(visit.category)} ·{" "}
                {plural(visit.partySize, "person", "people")} ·{" "}
                {ordinal(visit.visitNo)} visit
              </p>
            </div>
            <StatusBadge
              status={visit.status}
              tone={badge.tone}
              label={badge.label}
              hasDot={badge.hasDot}
            />
          </div>

          <GatePhoto
            photo={visit.photo}
            onLinkExpired={() => void visitRequest.makeRequest()}
          />

          <KeyValueList items={detailRows(visit, canOpenResident)} />

          {visit.timeline.length > 0 ? (
            <section>
              <h3 className="mb-3 text-base font-semibold text-content">
                Timeline
              </h3>
              <Timeline
                items={visit.timeline.map((timelineItem, itemPosition) => ({
                  key: `${timelineItem.type}-${itemPosition}`,
                  title: timelineItem.title,
                  time: formatTime(timelineItem.at),
                  detail: timelineItem.sub ?? undefined,
                  tone: toneOf(timelineItem.tone),
                }))}
              />
            </section>
          ) : null}
        </div>
      )}
    </Drawer>
  );
};

export default VisitDrawer;
