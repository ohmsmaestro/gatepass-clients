/** 182 · House 12 — unit detail (WebUnitDetail.dc.html) */
import {
  ChatBubbleLeftIcon,
  PencilSquareIcon,
} from "@heroicons/react/24/outline";
import { plural, todayDayKey } from "@gatepass/core";
import { useParams } from "react-router-dom";
import type { UnitDetail as UnitDetailResponse } from "@/api/interfaces/units";
import { getUnitApi, getUnitVisitsApi } from "@/api/units";
import { useCan } from "@/components/hooks/use-can";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRecordCrumb } from "@/components/hooks/use-record-crumb";
import PageHeader from "@/components/layout/page-header";
import EditUnitDrawer from "@/components/units/edit-unit-drawer";
import UnitMoneyCard from "@/components/units/unit-money-card";
import UnitPeopleCard from "@/components/units/unit-people-card";
import UnitVisitsCard from "@/components/units/unit-visits-card";
import Button from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { KeyValueList } from "@/components/ui/key-value-list";
import { SkeletonRows } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextLink } from "@/components/ui/text-link";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { formatDate } from "@/utils/functions/format";
import { occupancyBadge, unitKindLabel } from "@/utils/functions/people";

const EDIT_DRAWER = "edit";
const UNITS_PATH = "/units";

/** "None this year", "1", "3". */
function countOrNone(count: number, noneText: string): string {
  return count === 0 ? noneText : String(count);
}

type GateAccess = UnitDetailResponse["gateAccess"];

/**
 * "Incidents" on the Gate access card: the count, then the newest
 * incidents by reference ("INC-0412"), each opening the incident. The
 * references are links only for roles with Gates & incidents.
 */
function incidentsValue(gateAccess: GateAccess, canOpenRecords: boolean) {
  const incidentLinks = gateAccess.incidentLinks ?? [];
  if (incidentLinks.length === 0) {
    return countOrNone(gateAccess.incidents, "None this year");
  }
  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className="font-figure tabular-nums">{gateAccess.incidents}</span>
      {incidentLinks.map((incidentLink) =>
        canOpenRecords ? (
          <TextLink
            key={incidentLink.id}
            to={`/incidents/${encodeURIComponent(incidentLink.id)}`}
            className="text-sm"
            title={incidentLink.title}
          >
            {incidentLink.reference}
          </TextLink>
        ) : (
          <span
            key={incidentLink.id}
            className="text-sm text-content-secondary"
          >
            {incidentLink.reference}
          </span>
        ),
      )}
    </span>
  );
}

/**
 * "Watchlist links": the count, then the people or vehicles on the
 * watchlist because of those incidents, each opening the watchlist
 * searched for that entry.
 */
function watchlistValue(gateAccess: GateAccess, canOpenRecords: boolean) {
  const watchlistLinks = gateAccess.watchlistLinks ?? [];
  if (watchlistLinks.length === 0) {
    return countOrNone(gateAccess.watchlist, "None");
  }
  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className="font-figure tabular-nums">{gateAccess.watchlist}</span>
      {watchlistLinks.map((watchlistLink) =>
        canOpenRecords ? (
          <TextLink
            key={watchlistLink.id}
            to={`/watchlist?q=${encodeURIComponent(watchlistLink.label)}`}
            className="text-sm"
          >
            {watchlistLink.label}
          </TextLink>
        ) : (
          <span
            key={watchlistLink.id}
            className="text-sm text-content-secondary"
          >
            {watchlistLink.label}
          </span>
        ),
      )}
    </span>
  );
}

function unitRows(unit: UnitDetailResponse["unit"]) {
  return [
    { label: "Street", value: unit.street },
    {
      label: "Type",
      value: `${unitKindLabel(unit.kind)} · ${unit.bedrooms}-bed`,
    },
    {
      label: "Parking",
      value:
        unit.parkingSpaces === null || unit.parkingSpaces === undefined
          ? "Not set"
          : plural(unit.parkingSpaces, "space"),
    },
    ...(unit.bandName
      ? [{ label: "Service charge band", value: unit.bandName }]
      : []),
    { label: "Added", value: formatDate(unit.addedOn) },
  ];
}

const DetailSkeleton = () => (
  <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
    <Card>
      <SkeletonRows rows={5} label="Loading the unit" />
    </Card>
    <Card>
      <SkeletonRows rows={4} label="Loading the unit’s details" />
    </Card>
  </div>
);

/**
 * One unit: the people attached to it (read-only, from the landlord and
 * tenant apps), its visits this month, its attributes, its estate bills
 * and rent **status**, and its gate access. A vacant unit says who is
 * missing and offers the landlord invite.
 */
const UnitDetail = () => {
  const { unitId = "" } = useParams();
  const drawer = useOverlay("drawer");
  const canSeeGates = useCan("GATES");
  const unitRequest = useFetcher(getUnitApi, { unitId }, ["unitId"]);
  const unitDetail = unitRequest.response;
  const unit = unitDetail?.unit;
  useRecordCrumb("Houses & units", UNITS_PATH, unit?.label);

  const today = todayDayKey();
  const visitsRequest = useFetcher(
    getUnitVisitsApi,
    {
      // Without the Gates area the gate log is not asked for at all.
      unitId: canSeeGates ? unitId : "",
      from: `${today.slice(0, 8)}01`,
      to: today,
    },
    ["unitId"],
  );

  function refreshUnit() {
    void unitRequest.makeRequest();
  }

  if (!unitDetail || !unit) {
    const { error } = unitRequest;
    return (
      <div className="space-y-5">
        <PageHeader title="Unit" backTo={UNITS_PATH} />
        {error ? (
          <Card isPadded={false}>
            {error.status === 404 ? (
              <EmptyState
                title="This unit isn’t on the list"
                description="It may have been removed, or the link is wrong."
                action={
                  <ButtonLink to={UNITS_PATH} variant="outline" dimension="md">
                    Back to Houses & units
                  </ButtonLink>
                }
              />
            ) : (
              <ErrorState
                message={
                  isAccessDeniedError(error)
                    ? NO_PERMISSION_MESSAGE
                    : "We couldn’t load this unit."
                }
                onRetry={refreshUnit}
                traceId={error.traceId}
              />
            )}
          </Card>
        ) : (
          <DetailSkeleton />
        )}
      </div>
    );
  }

  const occupancy = occupancyBadge(unit.occupancy);
  const { people, gateAccess } = unitDetail;
  const hasResident = people.tenant?.inviteState === "ACCEPTED";
  const typeText = `${unit.bedrooms}-bed ${unitKindLabel(unit.kind).toLowerCase()}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title={unit.label}
        backTo={UNITS_PATH}
        badge={
          <StatusBadge
            status={unit.occupancy}
            tone={occupancy.tone}
            label={occupancy.label}
            hasDot
          />
        }
        subtitle={`${unit.street} · ${typeText} · ${occupancy.label.toLowerCase()}`}
        actions={
          <>
            {hasResident ? (
              <ButtonLink
                to={`/announcements?unitId=${encodeURIComponent(unit.id)}`}
                variant="outline"
                dimension="md"
                leftSlot={() => (
                  <ChatBubbleLeftIcon className="h-4 w-4" aria-hidden="true" />
                )}
              >
                Message household
              </ButtonLink>
            ) : null}
            <Button
              variant="outline"
              dimension="md"
              onClick={() => drawer.open(EDIT_DRAWER)}
              leftSlot={() => (
                <PencilSquareIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Edit unit
            </Button>
          </>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <UnitPeopleCard unitId={unit.id} people={people} />
          {canSeeGates ? (
            <UnitVisitsCard
              unitId={unit.id}
              visits={visitsRequest.response?.items}
              error={visitsRequest.error}
              onRetry={() => void visitsRequest.makeRequest()}
            />
          ) : null}
        </div>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Unit" />
            <KeyValueList items={unitRows(unit)} className="-mt-2.5" />
          </Card>
          <UnitMoneyCard
            money={unitDetail.money}
            landlordName={people.landlord?.name}
            tenantName={hasResident ? people.tenant?.name : undefined}
          />
          <Card>
            <CardHeader title="Gate access" />
            <KeyValueList
              className="-mt-2.5"
              items={[
                {
                  label: "Active passes",
                  value: (
                    <span className="font-figure tabular-nums">
                      {gateAccess.activePasses}
                    </span>
                  ),
                },
                {
                  label: "Incidents",
                  value: incidentsValue(gateAccess, canSeeGates),
                },
                {
                  label: "Watchlist links",
                  value: watchlistValue(gateAccess, canSeeGates),
                },
                ...(gateAccess.paused
                  ? [
                      {
                        label: "Access",
                        value: (
                          <StatusBadge
                            status="PAUSED"
                            tone="warning"
                            label="Paused"
                          />
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </Card>
        </div>
      </div>

      <EditUnitDrawer
        isOpen={drawer.value === EDIT_DRAWER}
        unit={unit}
        onClose={drawer.close}
        onSaved={() => {
          refreshUnit();
          drawer.close();
        }}
        onStale={refreshUnit}
      />
    </div>
  );
};

export default UnitDetail;
