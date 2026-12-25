/** 172 · Guards & gates (WebGuards.dc.html) */
import { DevicePhoneMobileIcon, PlusIcon } from "@heroicons/react/24/outline";
import { plural } from "@gatepass/core";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { GUARDS_PAGE_SIZE, getGuardsApi } from "@/api/guards";
import type {
  GuardCreateResponse,
  GuardListResponse,
  GuardListTab,
} from "@/api/interfaces/guards";
import type { LiveFeedEventType } from "@/api/live-feed";
import AddGuardDrawer from "@/components/guards/add-guard-drawer";
import EnrolPhoneModal from "@/components/guards/enrol-phone-modal";
import GatePhoneCard from "@/components/guards/gate-phone-card";
import GuardAddedModal, {
  type IssuedSetupCode,
} from "@/components/guards/guard-added-modal";
import GuardsTable, {
  GUARD_COLUMN_HEADINGS,
} from "@/components/guards/guards-table";
import RevokePhoneDialog from "@/components/guards/revoke-phone-dialog";
import { useFetcher } from "@/components/hooks/use-fetcher";
import {
  useListState,
  usePageWithinTotal,
} from "@/components/hooks/use-list-state";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useResync, useTopic } from "@/components/hooks/use-topic";
import PageHeader from "@/components/layout/page-header";
import Button from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { FilterChipMenu } from "@/components/ui/filter-chip-menu";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { Pagination } from "@/components/ui/pagination";
import { SearchField } from "@/components/ui/search-field";
import {
  type SegmentedTab,
  SegmentedTabs,
} from "@/components/ui/segmented-tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { TableFooter } from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/table-skeleton";
import EstateContext from "@/context/estate-context";
import LiveCountsContext from "@/context/live-counts-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import { RefetchHairline } from "@/components/ui/refetch-hairline";

/** Cache tags of this list (estate SYSTEM_DESIGN section 11). */
const LIST_CACHE_TAGS: readonly string[] = ["guards", "devices"];

const ALL_GATES = "";
const GUARD_TABS: readonly GuardListTab[] = [
  "ALL",
  "ON_SHIFT",
  "OFF",
  "SETUP_PENDING",
];
const LIST_DEFAULTS = { tab: "ALL" as GuardListTab, gateId: ALL_GATES };
/** `gateId` filters the table here: closing an overlay leaves it alone. */
const KEPT_FILTERS = ["gateId"] as const;

const ADD_GUARD_DRAWER = "add-guard";
const EDIT_GUARD_DRAWER = "edit-guard";
const GUARD_ADDED_MODAL = "guard-added";
const ENROL_PHONE_MODAL = "enrol-phone";
const REVOKE_PHONE_MODAL = "revoke-phone";
/** The gate the enrol modal starts with; `gateId` is the table's filter. */
const ENROL_GATE_PARAMETER = "forGate";

const GATE_PHONE_EVENTS: readonly LiveFeedEventType[] = [
  "gate_device.status",
  "enrolment.completed",
];
/** Events that arrive together are answered by one read. */
const REFRESH_SETTLE_MILLISECONDS = 500;

/** What the table reads as before the platform serves it (404). */
const EMPTY_GUARD_LIST: GuardListResponse = {
  items: [],
  page: 1,
  size: GUARDS_PAGE_SIZE,
  total: 0,
  tabCounts: { all: 0, onShift: 0, off: 0, setupPending: 0 },
};

/**
 * The estate's gate phones and guards. One card per gate shows its one
 * enrolled phone, live; the table lists the guards by tab. Guards are
 * added here (they never register themselves) and a phone is enrolled or,
 * when lost, revoked here. Tab, gate, search and page live in the address
 * bar; the drawers and modals are states of this page.
 */
const Guards = () => {
  const { gates } = EstateContext.useContainer();
  const { refreshLiveCounts } = LiveCountsContext.useContainer();
  const [searchParameters, setSearchParameters] = useSearchParams();
  const modal = useOverlay("modal", { keptParameters: KEPT_FILTERS });
  const drawer = useOverlay("drawer", { keptParameters: KEPT_FILTERS });
  const listState = useListState({
    defaults: LIST_DEFAULTS,
    allowedValues: { tab: GUARD_TABS },
  });
  const { tab, gateId } = listState.filters;
  /** The setup code just issued; in memory only, so a reload has none. */
  const [issuedCode, setIssuedCode] = useState<IssuedSetupCode | null>(null);

  const ensureGates = gates.ensure;
  const refreshGates = gates.refresh;
  useEffect(() => ensureGates(), [ensureGates]);

  const guardsRequest = useFetcher(
    getGuardsApi,
    {
      tab,
      gateId,
      search: listState.search,
      page: listState.page,
    },
    [],
    { cacheKey: "guards", tags: LIST_CACHE_TAGS },
  );
  const { error } = guardsRequest;
  const isNotServed = error?.status === 404;
  // After a failed request the rows on screen belong to an earlier one.
  const shownList = isNotServed
    ? EMPTY_GUARD_LIST
    : error
      ? undefined
      : guardsRequest.response;
  usePageWithinTotal(listState, shownList);
  const tabCounts = shownList?.tabCounts;
  const hasSearchOrGate = listState.search !== "" || gateId !== ALL_GATES;

  const refreshTimer = useRef<number>();
  useEffect(() => () => window.clearTimeout(refreshTimer.current), []);
  useTopic(GATE_PHONE_EVENTS, () => {
    window.clearTimeout(refreshTimer.current);
    refreshTimer.current = window.setTimeout(
      () => void refreshGates(),
      REFRESH_SETTLE_MILLISECONDS,
    );
  });
  useResync(() => {
    void refreshGates();
    void guardsRequest.makeRequest();
  });

  // "Guard added" without its code (a reload, a pasted link) has nothing to show.
  const closeModal = modal.close;
  useEffect(() => {
    if (modal.value === GUARD_ADDED_MODAL && issuedCode === null) {
      closeModal();
    }
  }, [modal.value, issuedCode, closeModal]);

  const tabs = useMemo(
    (): SegmentedTab<GuardListTab>[] => [
      { value: "ALL", label: "All", count: tabCounts?.all },
      { value: "ON_SHIFT", label: "On shift", count: tabCounts?.onShift },
      { value: "OFF", label: "Off", count: tabCounts?.off },
      {
        value: "SETUP_PENDING",
        label: "Setup pending",
        count: tabCounts?.setupPending,
      },
    ],
    [tabCounts],
  );

  const activeGates = useMemo(
    () => (gates.value ?? []).filter((gate) => gate.status === "ACTIVE"),
    [gates.value],
  );
  const gateOptions = useMemo(
    () => [
      { value: ALL_GATES, label: "All gates" },
      ...activeGates.map((gate) => ({ value: gate.id, label: gate.name })),
    ],
    [activeGates],
  );

  const revokedDeviceId = searchParameters.get("deviceId");
  const revokedGate =
    activeGates.find((gate) => gate.device?.id === revokedDeviceId) ?? null;
  const enrolGateId =
    searchParameters.get(ENROL_GATE_PARAMETER) ??
    // The route map names `gateId` for a link that opens the modal directly.
    (modal.value === ENROL_PHONE_MODAL ? gateId || null : null);

  function showAddedGuard(createResponse: GuardCreateResponse) {
    setIssuedCode({
      guardName: createResponse.guard.name,
      phone: createResponse.guard.phone,
      usualGate: createResponse.guard.usualGate,
      setupCode: createResponse.setupCode,
      expiresAt: createResponse.expiresAt,
      isReissue: false,
    });
    // One change of the address bar: the drawer gives way to the modal.
    setSearchParameters((currentParameters) => {
      const nextParameters = new URLSearchParams(currentParameters);
      nextParameters.delete("drawer");
      nextParameters.set("modal", GUARD_ADDED_MODAL);
      return nextParameters;
    });
    void guardsRequest.makeRequest();
    refreshLiveCounts();
  }

  function closeGuardAdded() {
    setIssuedCode(null);
    modal.close();
  }

  const subtitleParts = [
    tabCounts ? plural(tabCounts.all, "guard") : null,
    gates.value ? plural(activeGates.length, "gate") : null,
    "one enrolled phone per gate",
  ].filter(Boolean);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Guards & gates"
        subtitle={subtitleParts.join(" · ")}
        actions={
          <>
            <Button
              variant="outline"
              dimension="md"
              onClick={() => modal.open(ENROL_PHONE_MODAL)}
              leftSlot={() => (
                <DevicePhoneMobileIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Enrol a gate phone
            </Button>
            <Button
              variant="primary"
              dimension="md"
              onClick={() => drawer.open(ADD_GUARD_DRAWER)}
              leftSlot={() => (
                <PlusIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Add a guard
            </Button>
          </>
        }
      />

      <section aria-label="Gate phones">
        {gates.value === null ? (
          <div role="status" className="grid gap-4 lg:grid-cols-3">
            <span className="sr-only">Loading the gate phones</span>
            {Array.from({ length: 3 }, (_, cardNumber) => (
              <div
                key={cardNumber}
                className="rounded-lg border border-line bg-white p-4"
                aria-hidden="true"
              >
                <Skeleton className="h-5 w-24" />
                <Skeleton className="mt-2 h-3 w-40" />
                <Skeleton className="mt-5 h-3 w-full" />
              </div>
            ))}
          </div>
        ) : activeGates.length === 0 ? (
          <Card isPadded={false}>
            <EmptyState
              title="No gates yet"
              description="Add the estate’s gates in Settings, then enrol a phone for each."
            />
          </Card>
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            {activeGates.map((gate) => (
              <GatePhoneCard
                key={gate.id}
                gate={gate}
                onEnrol={(enrolledGateId) =>
                  modal.open(ENROL_PHONE_MODAL, {
                    [ENROL_GATE_PARAMETER]: enrolledGateId,
                  })
                }
                onRevoke={(deviceId) =>
                  modal.open(REVOKE_PHONE_MODAL, { deviceId })
                }
              />
            ))}
          </div>
        )}
      </section>

      <Card isPadded={false}>
        <ListToolbar
          tabs={
            <SegmentedTabs
              label="Guards by status"
              tabs={tabs}
              value={tab}
              onChange={(chosenTab) => listState.setFilter("tab", chosenTab)}
            />
          }
          search={
            <SearchField
              id="guards-search"
              placeholder="Search guards"
              value={listState.searchText}
              onChange={listState.setSearchText}
            />
          }
        >
          <FilterChipMenu
            label="Usual gate"
            value={gateId}
            onChange={(chosenGateId) =>
              listState.setFilter("gateId", chosenGateId)
            }
            options={gateOptions}
            menuAlignment="right"
          />
        </ListToolbar>

        {error && !isNotServed ? (
          <ErrorState
            message={
              isAccessDeniedError(error)
                ? NO_PERMISSION_MESSAGE
                : "We couldn’t load the guards."
            }
            onRetry={() => void guardsRequest.makeRequest()}
            traceId={error.traceId}
          />
        ) : shownList === undefined ? (
          <TableSkeleton
            columns={GUARD_COLUMN_HEADINGS}
            rows={6}
            label="Loading the guards"
          />
        ) : shownList.items.length === 0 ? (
          hasSearchOrGate || tab !== "ALL" ? (
            <EmptyState
              title="No guards match"
              description="No guard matches the tab, search and gate."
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
              title="No guards yet"
              description="Add your first guard and they can start today."
              action={
                <Button
                  variant="primary"
                  dimension="md"
                  onClick={() => drawer.open(ADD_GUARD_DRAWER)}
                >
                  Add a guard
                </Button>
              }
            />
          )
        ) : (
          <>
            <div
              aria-busy={guardsRequest.isLoading}
              className={
                guardsRequest.isLoading ? "relative opacity-60" : undefined
              }
            >
              <RefetchHairline isActive={guardsRequest.isLoading} />
              <GuardsTable guardRows={shownList.items} />
            </div>
            <TableFooter>
              <Pagination
                page={shownList.page}
                pageSize={shownList.size || GUARDS_PAGE_SIZE}
                totalRows={shownList.total}
                onPageChange={listState.setPage}
                rowsLabel={shownList.total === 1 ? "guard" : "guards"}
              />
            </TableFooter>
          </>
        )}
      </Card>

      <AddGuardDrawer
        isOpen={
          drawer.value === ADD_GUARD_DRAWER ||
          drawer.value === EDIT_GUARD_DRAWER
        }
        editedGuardId={
          drawer.value === EDIT_GUARD_DRAWER
            ? searchParameters.get("guardId")
            : null
        }
        onClose={drawer.close}
        onAdded={showAddedGuard}
        onSaved={() => {
          drawer.close();
          void guardsRequest.makeRequest();
        }}
      />
      <GuardAddedModal
        isOpen={modal.value === GUARD_ADDED_MODAL}
        issuedCode={issuedCode}
        onClose={closeGuardAdded}
      />
      <EnrolPhoneModal
        isOpen={modal.value === ENROL_PHONE_MODAL}
        initialGateId={enrolGateId}
        onClose={modal.close}
      />
      <RevokePhoneDialog
        isOpen={modal.value === REVOKE_PHONE_MODAL}
        gate={revokedGate}
        onClose={modal.close}
        onRevoked={() => {
          modal.close();
          void refreshGates();
        }}
      />
    </div>
  );
};

export default Guards;
