/** 185 · Landlords (WebLandlords.dc.html) */
import { PlusIcon } from "@heroicons/react/20/solid";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import type {
  LandlordListTab,
  LandlordRow,
  LandlordSort,
} from "@/api/interfaces/landlords";
import { LANDLORDS_PAGE_SIZE, getLandlordsApi } from "@/api/landlords";
import type { LiveFeedEventType } from "@/api/live-feed";
import { useFetcher } from "@/components/hooks/use-fetcher";
import {
  useListState,
  usePageWithinTotal,
} from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import CancelInviteDialog from "@/components/landlords/cancel-invite-dialog";
import InviteLandlordModal, {
  type SentLandlordInvite,
} from "@/components/landlords/invite-landlord-modal";
import InviteSentModal from "@/components/landlords/invite-sent-modal";
import LandlordStats from "@/components/landlords/landlord-stats";
import LandlordsTable, {
  LANDLORD_COLUMN_HEADINGS,
} from "@/components/landlords/landlords-table";
import {
  copyInviteLink,
  useResendInvite,
} from "@/components/landlords/use-invite-actions";
import PageHeader from "@/components/layout/page-header";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import {
  FilterChipMenu,
  type FilterChipOption,
} from "@/components/ui/filter-chip-menu";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import {
  type SegmentedTab,
  SegmentedTabs,
} from "@/components/ui/segmented-tabs";
import { StatCardSkeletons } from "@/components/ui/stat-card";
import { TableFooter } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import AuthContext from "@/context/auth-context";
import LiveCountsContext from "@/context/live-counts-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["landlords"];

const INVITE_MODAL = "invite";
const INVITE_SENT_MODAL = "invite-sent";
const CANCEL_INVITE_MODAL = "cancel-invite";

const LANDLORD_TABS: readonly LandlordListTab[] = ["ALL", "ACTIVE", "INVITES"];
const LANDLORD_SORTS: readonly LandlordSort[] = [
  "-invitedAt",
  "name",
  "-units",
];
/** A landlord who joins moves from "Invites" to "Active": the list is read again. */
const LANDLORD_JOINED_EVENTS: readonly LiveFeedEventType[] = [
  "landlord.joined",
];
const LIST_DEFAULTS = {
  tab: "ALL" as LandlordListTab,
  sort: "-invitedAt" as LandlordSort,
};

/** The orders the platform offers; the first is the design's "Sort: newest". */
const SORT_OPTIONS: FilterChipOption<LandlordSort>[] = [
  { value: "-invitedAt", label: "Sort: newest" },
  { value: "name", label: "Sort: name A–Z" },
  { value: "-units", label: "Sort: most units" },
];

/**
 * The estate's landlords with their units, tenants, identity check and
 * invite. Landlords join only by the estate's invite, sent from here;
 * tenants are invited by landlords. Tab, sort, search and page live in the
 * address bar; the invite, its confirmation and the cancel dialog are
 * overlays of this page.
 */
const Landlords = () => {
  const modal = useOverlay("modal");
  const [searchParameters] = useSearchParams();
  const { membership } = AuthContext.useContainer();
  const { refreshLiveCounts } = LiveCountsContext.useContainer();
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { tab: LANDLORD_TABS, sort: LANDLORD_SORTS },
    arrangementFilters: ["sort"],
  });
  const { tab, sort } = listState.filters;

  const landlordsRequest = useFetcher(
    getLandlordsApi,
    {
      tab,
      search: listState.search,
      sort,
      page: listState.page,
    },
    [],
    { cacheKey: "landlords", tags: LIST_CACHE_TAGS },
  );
  const landlordList = landlordsRequest.response;
  usePageWithinTotal(listState, landlordList);
  const stats = landlordList?.stats;

  /** 188 · Landlords — invite sent: its result lives in memory only. */
  const [sentInvite, setSentInvite] = useState<SentLandlordInvite | null>(null);
  /** Kept after the URL parameter is gone, while the dialog closes. */
  const [lastCancelledRow, setLastCancelledRow] = useState<LandlordRow | null>(
    null,
  );

  function refreshLandlords() {
    void landlordsRequest.makeRequest();
    refreshLiveCounts();
  }

  // `landlord.joined` from the live feed: the row, the tab counts and the
  // stat cards change. The sidebar badge follows through LiveCountsContext.
  useTopic(LANDLORD_JOINED_EVENTS, () => {
    void landlordsRequest.makeRequest();
  });
  useResync(() => {
    void landlordsRequest.makeRequest();
  });

  const { resendingInviteId, resendInvite } = useResendInvite(refreshLandlords);

  // After a reload there is no sent invite to confirm: the modal is dropped.
  const isSentModalOrphaned =
    modal.value === INVITE_SENT_MODAL && sentInvite === null;
  const closeModal = modal.close;
  useEffect(() => {
    if (isSentModalOrphaned) {
      closeModal();
    }
  }, [isSentModalOrphaned, closeModal]);

  const cancelledInviteId =
    modal.value === CANCEL_INVITE_MODAL
      ? searchParameters.get("inviteId")
      : null;
  const cancelledRow =
    landlordList?.items.find(
      (landlordRow) =>
        cancelledInviteId !== null &&
        landlordRow.invite?.id === cancelledInviteId,
    ) ?? null;

  const tabs = useMemo(
    (): SegmentedTab<LandlordListTab>[] => [
      { value: "ALL", label: "All", count: stats?.landlords },
      { value: "ACTIVE", label: "Active", count: stats?.active },
      { value: "INVITES", label: "Invites", count: stats?.invited },
    ],
    [stats],
  );

  function openCancelDialog(landlordRow: LandlordRow) {
    if (landlordRow.invite) {
      setLastCancelledRow(landlordRow);
      modal.open(CANCEL_INVITE_MODAL, { inviteId: landlordRow.invite.id });
    }
  }

  const inviteButton = (
    <Button
      variant="primary"
      dimension="md"
      onClick={() => modal.open(INVITE_MODAL)}
      leftSlot={() => <PlusIcon className="h-4 w-4" aria-hidden="true" />}
    >
      Invite a landlord
    </Button>
  );

  const shownCancelRow = cancelledRow ?? lastCancelledRow;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Landlords"
        subtitle="Landlords join only by your invite. They invite their own tenants."
        actions={inviteButton}
      />

      {stats ? (
        <LandlordStats stats={stats} />
      ) : landlordsRequest.error ? null : (
        <StatCardSkeletons cards={4} label="Loading the landlord figures" />
      )}

      <Card isPadded={false}>
        <ListToolbar
          tabs={
            <SegmentedTabs
              label="Landlords by status"
              tabs={tabs}
              value={tab}
              onChange={(chosenTab) => listState.setFilter("tab", chosenTab)}
            />
          }
          search={
            <SearchField
              id="landlords-search"
              placeholder="Name, phone or unit"
              value={listState.searchText}
              onChange={listState.setSearchText}
            />
          }
        >
          <FilterChipMenu
            label="Sort"
            value={sort}
            onChange={(chosenSort) => listState.setFilter("sort", chosenSort)}
            options={SORT_OPTIONS}
            menuAlignment="right"
          />
        </ListToolbar>

        {landlordList === undefined ? (
          landlordsRequest.error ? (
            <ErrorState
              message={
                isAccessDeniedError(landlordsRequest.error)
                  ? NO_PERMISSION_MESSAGE
                  : "We couldn’t load the landlords."
              }
              onRetry={() => void landlordsRequest.makeRequest()}
              traceId={landlordsRequest.error.traceId}
            />
          ) : (
            <TableSkeleton
              columns={LANDLORD_COLUMN_HEADINGS}
              label="Loading the landlords"
            />
          )
        ) : landlordList.items.length === 0 ? (
          listState.isFiltered ? (
            <EmptyState
              title="No landlords match"
              description="No landlord matches the search and tab."
              action={
                <Button
                  variant="outline"
                  dimension="md"
                  onClick={listState.clearFilters}
                >
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="No landlords yet"
              description="Invite the first one; they invite their own tenants."
              action={inviteButton}
            />
          )
        ) : (
          <>
            <div
              aria-busy={landlordsRequest.isLoading}
              className={
                landlordsRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={landlordsRequest.isLoading} />
              <LandlordsTable
                landlordRows={landlordList.items}
                resendingInviteId={resendingInviteId}
                onResendInvite={(landlordRow) => {
                  if (landlordRow.invite) {
                    void resendInvite(landlordRow.invite.id);
                  }
                }}
                onCopyInviteLink={(landlordRow) => {
                  if (landlordRow.invite) {
                    void copyInviteLink(landlordRow.invite.url);
                  }
                }}
                onCancelInvite={openCancelDialog}
              />
            </div>
            <TableFooter>
              <Pagination
                page={landlordList.page}
                pageSize={landlordList.size || LANDLORDS_PAGE_SIZE}
                totalRows={landlordList.total}
                onPageChange={listState.setPage}
                rowsLabel={landlordList.total === 1 ? "landlord" : "landlords"}
              />
            </TableFooter>
          </>
        )}
      </Card>

      <InviteLandlordModal
        isOpen={modal.value === INVITE_MODAL}
        estateName={membership?.name ?? "your estate"}
        prefilledUnitIds={
          modal.value === INVITE_MODAL ? searchParameters.getAll("unitId") : []
        }
        onClose={modal.close}
        onInvited={(invitedLandlord) => {
          setSentInvite(invitedLandlord);
          refreshLandlords();
          modal.open(INVITE_SENT_MODAL);
        }}
      />

      <InviteSentModal
        isOpen={modal.value === INVITE_SENT_MODAL && sentInvite !== null}
        sentInvite={sentInvite}
        onClose={modal.close}
      />

      <CancelInviteDialog
        isOpen={cancelledRow !== null}
        inviteId={shownCancelRow?.invite?.id ?? null}
        landlordName={shownCancelRow?.name ?? ""}
        onClose={modal.close}
        onCancelled={() => {
          refreshLandlords();
          modal.close();
        }}
      />
    </div>
  );
};

export default Landlords;
