/** 169 · Gate 1 — incident detail (WebIncidentDetail.dc.html) */
import { NoSymbolIcon, PhoneIcon } from "@heroicons/react/24/outline";
import { firstNameOf } from "@gatepass/core";
import { useEffect, useId, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  addIncidentNoteApi,
  getIncidentApi,
  markIncidentSeenApi,
  updateIncidentOwnerApi,
} from "@/api/incidents";
import type {
  IncidentCloseResponse,
  IncidentDetail,
} from "@/api/interfaces/incidents";
import type { LiveFeedEventType } from "@/api/live-feed";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRecordCrumb } from "@/components/hooks/use-record-crumb";
import { useRequest } from "@/components/hooks/use-request";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import AddNoteCard from "@/components/incidents/add-note-card";
import CloseIncidentModal from "@/components/incidents/close-incident-modal";
import IncidentPhoto from "@/components/incidents/incident-photo";
import { notifyIncidentClosed } from "@/components/incidents/notify-incident-closed";
import { useIncidentOwners } from "@/components/incidents/use-incident-owners";
import PageHeader from "@/components/layout/page-header";
import {
  NotifyError,
  NotifySuccess,
  NotifyWarning,
} from "@/components/toast/toast";
import { Avatar } from "@/components/ui/avatar";
import Button from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import {
  type KeyValueItem,
  KeyValueList,
} from "@/components/ui/key-value-list";
import { SkeletonRows } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextLink } from "@/components/ui/text-link";
import { Timeline, type TimelineItem } from "@/components/ui/timeline";
import { ValueMenu } from "@/components/ui/value-menu";
import { useCanCloseIncident } from "@/components/hooks/use-can";
import AuthContext from "@/context/auth-context";
import LiveCountsContext from "@/context/live-counts-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
  isStaleVersionError,
} from "@/utils/functions/conflict";
import {
  INCIDENTS_PATH,
  incidentCategoryBadge,
  incidentRaisedSentence,
  incidentStatusBadge,
  incidentTimelineItems,
  incidentTitle,
  isIncidentOpen,
  seenByText,
  subscribeToIncidentChanges,
} from "@/utils/functions/incidents";
import { track } from "@/utils/functions/track";

const CLOSE_MODAL = "close";
const UNASSIGNED = "";
/** The page counts as seen once it has been open and visible this long. */
const SEEN_AFTER_MILLISECONDS = 1000;
const PENDING_NOTE_KEY = "pending-note";

const INCIDENT_EVENTS: readonly LiveFeedEventType[] = [
  "incident.updated",
  "sos.recipient_updated",
  "incident.closed",
];

const OUTCOME_LABELS: Record<string, string> = {
  HANDLED_ON_SITE: "Handled on site",
  AUTHORITIES_CALLED: "Police or LASEMA called",
  FALSE_ALARM: "False alarm",
  STILL_A_RISK: "Still a risk",
};

const DetailSkeleton = () => (
  <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
    <Card>
      <SkeletonRows rows={6} label="Loading the incident" />
    </Card>
    <Card>
      <SkeletonRows rows={5} label="Loading the incident’s details" />
    </Card>
  </div>
);

/**
 * One incident or emergency alert: what happened in order, the visit and
 * the incident it links to, who raised it, where, who owns it and (on an
 * emergency alert) how many of the people alerted have seen it. From here
 * the guard is called, the person is put on the watchlist, a note is
 * added, the owner is changed and the incident is closed
 * (`?modal=close`). Opening an emergency alert counts as seeing it after
 * one second. The page follows the incident live.
 */
const IncidentDetailPage = () => {
  const { incidentId = "" } = useParams();
  const navigate = useNavigate();
  const modal = useOverlay("modal");
  const { user } = AuthContext.useContainer();
  const canCloseOrdinaryIncident = useCanCloseIncident(false);
  const canCloseEmergencyAlert = useCanCloseIncident(true);
  const { refreshLiveCounts } = LiveCountsContext.useContainer();
  const ownerLabelId = useId();

  const incidentRequest = useFetcher(getIncidentApi, { incidentId }, [
    "incidentId",
  ]);
  const incident: IncidentDetail | undefined =
    incidentRequest.response?.id === incidentId
      ? incidentRequest.response
      : undefined;
  useRecordCrumb("Incidents", INCIDENTS_PATH, incident?.reference);

  const noteRequest = useRequest(addIncidentNoteApi);
  const ownerRequest = useRequest(updateIncidentOwnerApi);
  /** The note being saved, shown on the timeline as "Sending…". */
  const [pendingNote, setPendingNote] = useState<string | null>(null);
  const isOpen = incident ? isIncidentOpen(incident.status) : false;
  const ownerOptions = useIncidentOwners(isOpen);

  function refreshIncident() {
    void incidentRequest.makeRequest();
  }

  useTopic(INCIDENT_EVENTS, (liveFeedEvent) => {
    const eventIncidentId = liveFeedEvent.data.incidentId;
    if (eventIncidentId === undefined || eventIncidentId === incidentId) {
      refreshIncident();
    }
  });
  useResync(refreshIncident);
  // "Undo" in the closed toast reopens it while this page may be open.
  useEffect(
    () => subscribeToIncidentChanges(() => void incidentRequest.makeRequest()),
    // The request function changes every render; the subscription must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [incidentId],
  );

  /*
   * An emergency alert the signed-in user was sent is marked seen once
   * its page has been open and visible for a second (estate PRD 6.5).
   */
  const needsSeenMark =
    incident !== undefined &&
    incident.category === "EMERGENCY" &&
    isOpen &&
    incident.recipients.total > 0 &&
    !incident.recipients.youSeen;
  useEffect(() => {
    if (!needsSeenMark) {
      return undefined;
    }
    let seenTimer: number | undefined;
    async function markSeen() {
      const [, error] = await markIncidentSeenApi(incidentId);
      if (!error) {
        void incidentRequest.makeRequest();
        refreshLiveCounts();
      }
    }
    function startTimerWhenVisible() {
      window.clearTimeout(seenTimer);
      if (document.visibilityState === "visible") {
        seenTimer = window.setTimeout(
          () => void markSeen(),
          SEEN_AFTER_MILLISECONDS,
        );
      }
    }
    startTimerWhenVisible();
    document.addEventListener("visibilitychange", startTimerWhenVisible);
    return () => {
      window.clearTimeout(seenTimer);
      document.removeEventListener("visibilitychange", startTimerWhenVisible);
    };
    // Runs once per incident that still needs the mark.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsSeenMark, incidentId]);

  const timelineItems = useMemo((): TimelineItem[] => {
    if (!incident) {
      return [];
    }
    const savedItems = incidentTimelineItems(incident);
    return pendingNote === null
      ? savedItems
      : [
          ...savedItems,
          {
            key: PENDING_NOTE_KEY,
            title: `Note from ${user?.firstName || "you"}`,
            time: "Sending…",
            detail: `“${pendingNote}”`,
            tone: "info",
          },
        ];
  }, [incident, pendingNote, user?.firstName]);

  if (!incident) {
    const { error } = incidentRequest;
    return (
      <div className="space-y-5">
        <PageHeader title="Incident" backTo={INCIDENTS_PATH} />
        {error ? (
          <Card isPadded={false}>
            {error.status === 404 ? (
              <EmptyState
                title="This incident isn’t on the list"
                description="It may not exist, or the link is wrong."
                action={
                  <ButtonLink
                    to={INCIDENTS_PATH}
                    variant="outline"
                    dimension="md"
                  >
                    Back to Incidents
                  </ButtonLink>
                }
              />
            ) : (
              <ErrorState
                message={
                  isAccessDeniedError(error)
                    ? NO_PERMISSION_MESSAGE
                    : "We couldn’t load this incident."
                }
                onRetry={refreshIncident}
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

  const shownIncident = incident;
  const isEmergency = shownIncident.category === "EMERGENCY";
  const status = incidentStatusBadge(
    shownIncident.status,
    shownIncident.category,
  );
  const raiserFirstName = firstNameOf(shownIncident.raisedBy.name);
  // Front desk logs, notes and closes ordinary incidents, not emergency alerts.
  const canClose =
    isOpen && (isEmergency ? canCloseEmergencyAlert : canCloseOrdinaryIncident);

  async function addNote(noteText: string): Promise<boolean> {
    setPendingNote(noteText);
    const [, error] = await noteRequest.makeRequest({
      incidentId: shownIncident.id,
      text: noteText,
    });
    if (error) {
      setPendingNote(null);
      NotifyError(
        isAccessDeniedError(error)
          ? NO_PERMISSION_MESSAGE
          : error.status === 404
            ? "Notes aren’t available yet."
            : "We couldn’t save your note. Try again.",
      );
      return false;
    }
    track("incident_note_added", { category: shownIncident.category });
    await incidentRequest.makeRequest();
    setPendingNote(null);
    return true;
  }

  async function changeOwner(ownerUserId: string) {
    if (ownerUserId === (shownIncident.owner?.userId ?? UNASSIGNED)) {
      return;
    }
    const isUnassigning = ownerUserId === UNASSIGNED;
    const [, error] = await ownerRequest.makeRequest({
      incidentId: shownIncident.id,
      version: shownIncident.version,
      // `null` leaves the incident with no owner.
      ownerUserId: isUnassigning ? null : ownerUserId,
    });
    if (error) {
      if (isStaleVersionError(error)) {
        NotifyWarning("Someone else changed this incident. Try again.");
        refreshIncident();
        return;
      }
      NotifyError(
        isAccessDeniedError(error) ? NO_PERMISSION_MESSAGE : error.message,
      );
      return;
    }
    track("incident_owner_changed", { category: shownIncident.category });
    NotifySuccess(isUnassigning ? "Owner removed" : "Owner changed");
    refreshIncident();
  }

  function showClosed(closeResponse: IncidentCloseResponse) {
    refreshLiveCounts();
    if (isIncidentOpen(closeResponse.incident.status)) {
      // "Still a risk": it stays open as watching, on this page.
      modal.close();
      refreshIncident();
      NotifySuccess(`${closeResponse.incident.reference} is being watched`);
      return;
    }
    navigate(INCIDENTS_PATH);
    notifyIncidentClosed(closeResponse, refreshLiveCounts);
  }

  async function showAlreadyClosed() {
    modal.close();
    const [latestIncident] = await incidentRequest.makeRequest();
    const closedByName = latestIncident?.closedBy?.name;
    NotifyWarning(
      closedByName
        ? `${shownIncident.reference} was already closed by ${closedByName}`
        : `${shownIncident.reference} was already closed`,
    );
    refreshLiveCounts();
  }

  /* The owner picker: team members who hold Gates & incidents. */
  const currentOwnerId = shownIncident.owner?.userId ?? UNASSIGNED;
  const currentOwnerName = shownIncident.owner?.name ?? "";
  const ownerMenuOptions = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...(currentOwnerId === UNASSIGNED ||
    ownerOptions.some((option) => option.userId === currentOwnerId)
      ? []
      : [{ value: currentOwnerId, label: currentOwnerName }]),
    ...ownerOptions.map((option) => ({
      value: option.userId,
      // The owner reads as the incident names them ("Mr Bayo").
      label:
        option.userId === currentOwnerId && currentOwnerName
          ? currentOwnerName
          : option.name,
    })),
  ];
  const canChangeOwner = isOpen && ownerOptions.length > 0;

  const category = incidentCategoryBadge(shownIncident.category);
  const detailItems: KeyValueItem[] = [
    { label: "Raised by", value: shownIncident.raisedBy.name },
    { label: "Where", value: shownIncident.where || "—" },
    {
      label: "Type",
      value: shownIncident.typeLabel || category.label,
    },
    {
      label: "Owner",
      value: canChangeOwner ? (
        <ValueMenu
          value={currentOwnerId}
          onChange={(chosenOwnerId) => void changeOwner(chosenOwnerId)}
          options={ownerMenuOptions}
          labelledBy={ownerLabelId}
          disabled={ownerRequest.isLoading}
        />
      ) : currentOwnerName ? (
        currentOwnerName
      ) : (
        <span className="text-content-muted">Unassigned</span>
      ),
    },
    ...(isEmergency && shownIncident.recipients.total > 0
      ? [{ label: "Seen by", value: seenByText(shownIncident.recipients) }]
      : []),
    ...(!shownIncident.linkedVisit && shownIncident.linkedIncident
      ? [
          {
            label: "Linked incident",
            value: (
              <TextLink
                to={`${INCIDENTS_PATH}/${encodeURIComponent(shownIncident.linkedIncident.id)}`}
              >
                {shownIncident.linkedIncident.reference}
              </TextLink>
            ),
          },
        ]
      : []),
    ...(shownIncident.outcome
      ? [
          {
            label: "Outcome",
            value:
              OUTCOME_LABELS[shownIncident.outcome] ?? shownIncident.outcome,
          },
        ]
      : []),
    ...(shownIncident.reportNumber
      ? [{ label: "Report number", value: shownIncident.reportNumber }]
      : []),
    ...(shownIncident.closedBy
      ? [{ label: "Closed by", value: shownIncident.closedBy.name }]
      : []),
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={incidentTitle(shownIncident)}
        backTo={INCIDENTS_PATH}
        badge={
          <StatusBadge
            status={shownIncident.status}
            tone={status.tone}
            label={status.label}
            hasDot={status.hasDot}
          />
        }
        subtitle={`${shownIncident.reference} · ${incidentRaisedSentence(shownIncident.openedAt)} · raised by ${shownIncident.raisedBy.name}`}
        actions={
          <>
            {shownIncident.raisedBy.phone ? (
              <ButtonLink
                to={`tel:${shownIncident.raisedBy.phone}`}
                variant="outline"
                dimension="md"
                leftSlot={() => (
                  <PhoneIcon className="h-4 w-4" aria-hidden="true" />
                )}
              >
                Call {raiserFirstName}
              </ButtonLink>
            ) : null}
            <ButtonLink
              to={`/watchlist?modal=add&incidentId=${encodeURIComponent(shownIncident.id)}`}
              variant="outline"
              dimension="md"
              leftSlot={() => (
                <NoSymbolIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Add to watchlist
            </ButtonLink>
            {canClose ? (
              <Button
                variant="primary"
                dimension="md"
                onClick={() => modal.open(CLOSE_MODAL)}
              >
                Close incident
              </Button>
            ) : null}
          </>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card>
            <CardHeader title="What happened" />
            {shownIncident.description ? (
              <p className="mb-4 whitespace-pre-line text-base text-content-secondary">
                {shownIncident.description}
              </p>
            ) : null}
            {timelineItems.length > 0 ? (
              <Timeline items={timelineItems} />
            ) : (
              <p className="text-base text-content-secondary">
                Nothing has been recorded yet.
              </p>
            )}
          </Card>

          {shownIncident.linkedVisit ? (
            <Card>
              <CardHeader
                title="Linked visit"
                action={
                  <TextLink
                    to={`/gate-activity?visit=${encodeURIComponent(shownIncident.linkedVisit.visitId)}`}
                  >
                    Open visit
                  </TextLink>
                }
              />
              <div className="flex items-center gap-3">
                <Avatar
                  name={shownIncident.linkedVisit.label}
                  dimension="md"
                  tone="neutral"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-base font-medium text-content">
                    {shownIncident.linkedVisit.label}
                  </p>
                  <p className="text-sm text-content-secondary">
                    {shownIncident.linkedVisit.context}
                  </p>
                </div>
                {shownIncident.linkedIncident ? (
                  <TextLink
                    to={`${INCIDENTS_PATH}/${encodeURIComponent(shownIncident.linkedIncident.id)}`}
                    aria-label={`Linked incident ${shownIncident.linkedIncident.reference}`}
                    className="shrink-0 hover:no-underline"
                  >
                    <StatusBadge
                      status={shownIncident.linkedIncident.status}
                      tone={
                        isIncidentOpen(shownIncident.linkedIncident.status)
                          ? "warning"
                          : "neutral"
                      }
                      label={shownIncident.linkedIncident.reference}
                    />
                  </TextLink>
                ) : null}
              </div>
            </Card>
          ) : null}
        </div>

        <div className="space-y-5">
          <Card>
            <span id={ownerLabelId} className="sr-only">
              Owner of this incident
            </span>
            <CardHeader title="Details" />
            <KeyValueList items={detailItems} />
            {shownIncident.closingNote ? (
              <p className="mt-3 border-t border-line-soft pt-3 text-base text-content-secondary">
                “{shownIncident.closingNote}”
              </p>
            ) : null}
          </Card>

          {shownIncident.photoUrl !== null ? (
            <Card>
              <CardHeader title="Gate photo" />
              <IncidentPhoto photoUrl={shownIncident.photoUrl} />
            </Card>
          ) : null}

          <AddNoteCard isSending={noteRequest.isLoading} onAddNote={addNote} />
        </div>
      </div>

      <CloseIncidentModal
        isOpen={modal.value === CLOSE_MODAL && canClose}
        incident={shownIncident}
        onClose={modal.close}
        onClosed={showClosed}
        onAlreadyClosed={() => void showAlreadyClosed()}
      />
    </div>
  );
};

export default IncidentDetailPage;
