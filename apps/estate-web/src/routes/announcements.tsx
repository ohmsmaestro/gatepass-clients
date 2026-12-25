/** 196 · Announcements (WebAnnouncements.dc.html) */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ANNOUNCEMENTS_PAGE_SIZE,
  getAnnouncementAudiencesApi,
  getAnnouncementsApi,
} from "@/api/announcements";
import type {
  Announcement,
  AnnouncementCreateResponse,
  AudienceRole,
} from "@/api/interfaces/announcements";
import AnnouncementActionDialog, {
  type AnnouncementAction,
} from "@/components/announcements/announcement-action-dialog";
import AnnouncementSentModal from "@/components/announcements/announcement-sent-modal";
import Composer from "@/components/announcements/composer";
import SentList from "@/components/announcements/sent-list";
import { useFetcher } from "@/components/hooks/use-fetcher";
import {
  useListState,
  usePageWithinTotal,
} from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import PageHeader from "@/components/layout/page-header";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterChipMenu } from "@/components/ui/filter-chip-menu";
import { Pagination } from "@/components/ui/pagination";
import { SkeletonRows } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table";
import { AUDIENCE_ROLES } from "@/utils/functions/announcements";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["announcements"];

const SENT_MODAL = "sent";
const ALL_AUDIENCES = "";
const LIST_DEFAULTS = { audience: ALL_AUDIENCES as AudienceRole | "" };
const AUDIENCE_FILTER_VALUES: readonly string[] = [
  ALL_AUDIENCES,
  ...AUDIENCE_ROLES,
];
const AUDIENCE_OPTIONS: { value: AudienceRole | ""; label: string }[] = [
  { value: ALL_AUDIENCES, label: "All audiences" },
  { value: "RESIDENTS", label: "Residents" },
  { value: "LANDLORDS", label: "Landlords" },
  { value: "GUARDS", label: "Guards" },
];
/** Parameters that preselect the audience; gone once the composer is cleared. */
const PRESELECT_PARAMETERS = ["unitId", "streetId"];

interface PendingAction {
  action: AnnouncementAction;
  announcement: Announcement;
}

/**
 * Write an announcement on the left, see what was sent on the right.
 * Announcements go to residents, landlords and guards in their apps, with
 * SMS as a paid extra. The composer is part of the page, not a modal;
 * after sending, 197 · Announcements — sent confirms who it reached and
 * "Done" clears the composer. Every console role may send; the platform
 * limits the audiences to what the role can see. The audience filter of
 * the Sent card lives in the address bar; `?unitId=` and `?streetId=`
 * ("Message" on a unit, resident or landlord page) preselect who it goes
 * to.
 */
const Announcements = () => {
  const [searchParameters, setSearchParameters] = useSearchParams();
  const modal = useOverlay("modal");
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { audience: AUDIENCE_FILTER_VALUES },
  });
  const { audience } = listState.filters;
  /** The send just made; in memory only, so a reload has none. */
  const [sentResult, setSentResult] =
    useState<AnnouncementCreateResponse | null>(null);
  /** Remounts the composer, which clears it. */
  const [composerNumber, setComposerNumber] = useState(0);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );

  const audiencesRequest = useFetcher(getAnnouncementAudiencesApi, {});
  const announcementsRequest = useFetcher(
    getAnnouncementsApi,
    {
      audience,
      page: listState.page,
    },
    [],
    { cacheKey: "announcements", tags: LIST_CACHE_TAGS },
  );
  const listError = announcementsRequest.error;
  const isListNotServed = listError?.status === 404;
  // After a failed request the rows on screen belong to an earlier one.
  const shownList = listError ? undefined : announcementsRequest.response;
  usePageWithinTotal(listState, shownList);

  // A landlord's "Message" lists each unit; one house is what can be sent to.
  const initialUnitId = searchParameters.get("unitId");
  const initialStreetId = searchParameters.get("streetId");

  // "Announcement sent" without its result (a reload, a pasted link) has nothing to show.
  const isSentModalOpen = modal.value === SENT_MODAL && sentResult !== null;

  function clearComposer() {
    setSentResult(null);
    setComposerNumber((currentNumber) => currentNumber + 1);
    // One change of the address bar: the modal and the preselection go.
    setSearchParameters(
      (currentParameters) => {
        const nextParameters = new URLSearchParams(currentParameters);
        nextParameters.delete("modal");
        for (const parameterName of PRESELECT_PARAMETERS) {
          nextParameters.delete(parameterName);
        }
        return nextParameters;
      },
      { replace: true },
    );
  }

  function showSent(result: AnnouncementCreateResponse) {
    setSentResult(result);
    modal.open(SENT_MODAL);
    void announcementsRequest.makeRequest();
  }

  function showScheduled() {
    clearComposer();
    void announcementsRequest.makeRequest();
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Announcements"
        subtitle="Reach residents, landlords and guards in the app, with SMS for urgent notices"
      />

      <div className="grid items-start gap-4 xl:grid-cols-[1.15fr_1fr]">
        {audiencesRequest.error && audiencesRequest.error.status !== 404 ? (
          <Card isPadded={false}>
            <ErrorState
              message={
                isAccessDeniedError(audiencesRequest.error)
                  ? NO_PERMISSION_MESSAGE
                  : "We couldn’t load who you can send to."
              }
              onRetry={() => void audiencesRequest.makeRequest()}
              traceId={audiencesRequest.error.traceId}
            />
          </Card>
        ) : (
          <Composer
            key={composerNumber}
            audiences={audiencesRequest.response}
            isNotServed={audiencesRequest.error?.status === 404}
            initialUnitId={initialUnitId}
            initialStreetId={initialStreetId}
            onSent={showSent}
            onScheduled={showScheduled}
          />
        )}

        <Card isPadded={false}>
          <div className="flex items-center justify-between gap-3 px-5 pb-3 pt-5">
            <h2 className="text-md font-semibold text-content">Sent</h2>
            <FilterChipMenu
              label="Audience"
              value={audience}
              onChange={(chosenAudience) =>
                listState.setFilter("audience", chosenAudience)
              }
              options={AUDIENCE_OPTIONS}
              menuAlignment="right"
            />
          </div>

          {isListNotServed ? (
            <EmptyState title="Nothing sent yet." />
          ) : listError ? (
            <ErrorState
              message={
                isAccessDeniedError(listError)
                  ? NO_PERMISSION_MESSAGE
                  : "We couldn’t load the announcements."
              }
              onRetry={() => void announcementsRequest.makeRequest()}
              traceId={listError.traceId}
            />
          ) : shownList === undefined ? (
            <div className="px-5 pb-5">
              <SkeletonRows rows={3} label="Loading the announcements" />
            </div>
          ) : shownList.items.length === 0 ? (
            audience === ALL_AUDIENCES ? (
              <EmptyState title="Nothing sent yet." />
            ) : (
              <EmptyState
                title="Nothing sent to this audience"
                action={
                  <Button
                    variant="outline"
                    dimension="md"
                    onClick={listState.clearFilters}
                  >
                    Clear filter
                  </Button>
                }
              />
            )
          ) : (
            <>
              <div
                aria-busy={announcementsRequest.isLoading}
                className={
                  announcementsRequest.isLoading
                    ? "relative opacity-60"
                    : undefined
                }
              >
                <RefetchHairline isActive={announcementsRequest.isLoading} />
                <SentList
                  announcements={shownList.items}
                  onUnpin={(announcement) =>
                    setPendingAction({ action: "unpin", announcement })
                  }
                  onCancel={(announcement) =>
                    setPendingAction({ action: "cancel", announcement })
                  }
                />
              </div>
              {shownList.total > (shownList.size || ANNOUNCEMENTS_PAGE_SIZE) ? (
                <TableFooter>
                  <Pagination
                    page={shownList.page}
                    pageSize={shownList.size || ANNOUNCEMENTS_PAGE_SIZE}
                    totalRows={shownList.total}
                    onPageChange={listState.setPage}
                    rowsLabel={
                      shownList.total === 1 ? "announcement" : "announcements"
                    }
                  />
                </TableFooter>
              ) : null}
            </>
          )}
        </Card>
      </div>

      <AnnouncementSentModal
        isOpen={isSentModalOpen}
        sentResult={sentResult}
        onDone={clearComposer}
      />
      <AnnouncementActionDialog
        action={pendingAction?.action ?? null}
        announcement={pendingAction?.announcement ?? null}
        onClose={() => setPendingAction(null)}
        onChanged={() => {
          setPendingAction(null);
          void announcementsRequest.makeRequest();
        }}
      />
    </div>
  );
};

export default Announcements;
