/** 173 · Musa Abubakar — guard detail (WebGuardDetail.dc.html) */
import {
  ArrowRightOnRectangleIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  FingerPrintIcon,
  KeyIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline";
import { plural, todayDayKey } from "@gatepass/core";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { createGuardSetupCodeApi, getGuardApi } from "@/api/guards";
import type { GuardDetail, GuardDetailTab } from "@/api/interfaces/guards";
import AddGuardDrawer from "@/components/guards/add-guard-drawer";
import GuardAddedModal, {
  type IssuedSetupCode,
} from "@/components/guards/guard-added-modal";
import GuardLogTable from "@/components/guards/guard-log-table";
import GuardProfileCard from "@/components/guards/guard-profile-card";
import {
  GateLogPanel,
  IncidentsPanel,
  ShiftsPanel,
} from "@/components/guards/guard-tab-panels";
import GuardWeekStrip from "@/components/guards/guard-week-strip";
import RemoveGuardDialog from "@/components/guards/remove-guard-dialog";
import ResetPinModal from "@/components/guards/reset-pin-modal";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRecordCrumb } from "@/components/hooks/use-record-crumb";
import { useRequest } from "@/components/hooks/use-request";
import PageHeader from "@/components/layout/page-header";
import { NotifyError } from "@/components/toast/toast";
import Button from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { SkeletonRows } from "@/components/ui/skeleton";
import { StatCard, StatCardGrid } from "@/components/ui/stat-card";
import { StatusBadge } from "@/components/ui/status-badge";
import { TextLink } from "@/components/ui/text-link";
import { UnderlineTabs } from "@/components/ui/underline-tabs";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import {
  guardRoleLabel,
  guardStatusBadge,
  isWorkedShift,
  shiftHoursLabel,
  usualGateLabel,
} from "@/utils/functions/guards";

const GUARDS_PATH = "/guards";
const GUARD_TABS: readonly GuardDetailTab[] = [
  "OVERVIEW",
  "GATE_LOG",
  "SHIFTS",
  "INCIDENTS",
];
const TAB_LABELS: Record<GuardDetailTab, string> = {
  OVERVIEW: "Overview",
  GATE_LOG: "Gate log",
  SHIFTS: "Shifts",
  INCIDENTS: "Incidents",
};

const RESET_PIN_MODAL = "reset-pin";
const REMOVE_MODAL = "remove";
const GUARD_ADDED_MODAL = "guard-added";
const EDIT_GUARD_DRAWER = "edit-guard";

/** What the page knows about today from the week's shifts (overview tab). */
interface TodayShift {
  isSignedIn: boolean;
  gateName: string;
  /** "day shift 7 am – 7 pm" */
  sentence: string;
}

function todayShiftOf(guardDetail: GuardDetail): TodayShift | null {
  const today = todayDayKey();
  const shift = (guardDetail.weekRoster ?? []).find(
    (candidateShift) =>
      candidateShift.date === today && isWorkedShift(candidateShift),
  );
  return shift
    ? {
        isSignedIn: shift.state === "SIGNED_IN",
        gateName: shift.gateName,
        sentence: `${shift.template.toLowerCase()} shift ${shiftHoursLabel(shift)}`,
      }
    : null;
}

const DetailSkeleton = () => (
  <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
    <Card>
      <SkeletonRows rows={5} label="Loading the guard" />
    </Card>
    <Card>
      <SkeletonRows rows={4} label="Loading the guard’s profile" />
    </Card>
  </div>
);

/**
 * One guard: the week's figures, what they logged today, the week's
 * shifts and their profile, with the Gate log, Shifts and Incidents tabs
 * (`?tab=`) showing the first rows of each. From here a guard is called,
 * edited, has their PIN reset (`?modal=reset-pin`), is sent a new setup
 * code, or is removed (`?modal=remove`). Shifts themselves are set in the
 * roster, never here.
 */
const GuardDetailPage = () => {
  const { guardId = "" } = useParams();
  const navigate = useNavigate();
  const [searchParameters] = useSearchParams();
  const modal = useOverlay("modal");
  const drawer = useOverlay("drawer");
  const requestedTab = searchParameters.get("tab") as GuardDetailTab | null;
  const tab: GuardDetailTab =
    requestedTab && GUARD_TABS.includes(requestedTab)
      ? requestedTab
      : "OVERVIEW";

  const guardRequest = useFetcher(getGuardApi, { guardId, tab }, ["guardId"]);
  const guardDetail =
    guardRequest.response?.guard.id === guardId
      ? guardRequest.response
      : undefined;
  const guard = guardDetail?.guard;
  useRecordCrumb("Guards & gates", GUARDS_PATH, guard?.name);

  const setupCodeRequest = useRequest(createGuardSetupCodeApi);
  /** A setup code just issued; in memory only, so a reload has none. */
  const [issuedCode, setIssuedCode] = useState<IssuedSetupCode | null>(null);

  /*
   * Only the overview tab carries the week's shifts; the other tabs keep
   * what it said about today.
   */
  const lastTodayShift = useRef<TodayShift | null>(null);
  if (guardDetail?.weekRoster) {
    lastTodayShift.current = todayShiftOf(guardDetail);
  }
  const todayShift = lastTodayShift.current;

  const closeModal = modal.close;
  useEffect(() => {
    if (modal.value === GUARD_ADDED_MODAL && issuedCode === null) {
      closeModal();
    }
  }, [modal.value, issuedCode, closeModal]);

  function refreshGuard() {
    void guardRequest.makeRequest();
  }

  if (!guardDetail || !guard) {
    const { error } = guardRequest;
    return (
      <div className="space-y-5">
        <PageHeader title="Guard" backTo={GUARDS_PATH} />
        {error ? (
          <Card isPadded={false}>
            {error.status === 404 ? (
              <EmptyState
                title="This guard isn’t on the list"
                description="They may have been removed, or the link is wrong."
                action={
                  <ButtonLink to={GUARDS_PATH} variant="outline" dimension="md">
                    Back to Guards & gates
                  </ButtonLink>
                }
              />
            ) : (
              <ErrorState
                message={
                  isAccessDeniedError(error)
                    ? NO_PERMISSION_MESSAGE
                    : "We couldn’t load this guard."
                }
                onRetry={refreshGuard}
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

  const { stats } = guardDetail;
  const isOnShift =
    guard.status === "ACTIVE" &&
    (guardDetail.onShift ?? todayShift?.isSignedIn ?? false);
  const status = guardStatusBadge(guard.status, isOnShift);
  const shiftGateName = todayShift?.gateName ?? guard.usualGate;
  const subtitle = [
    guardRoleLabel(guard.role),
    usualGateLabel(guard.usualGate),
    todayShift?.sentence,
  ]
    .filter(Boolean)
    .join(" · ");
  const guardPath = `${GUARDS_PATH}/${encodeURIComponent(guard.id)}`;

  async function issueSetupCode() {
    if (!guard) {
      return;
    }
    const [setupCodeResponse, error] = await setupCodeRequest.makeRequest(
      guard.id,
    );
    if (error) {
      NotifyError(
        isAccessDeniedError(error)
          ? NO_PERMISSION_MESSAGE
          : "We couldn’t make a setup code. Try again.",
      );
      return;
    }
    setIssuedCode({
      guardName: guard.name,
      phone: guard.phone,
      usualGate: guard.usualGate,
      setupCode: setupCodeResponse.setupCode,
      expiresAt: setupCodeResponse.expiresAt,
      isReissue: true,
    });
    modal.open(GUARD_ADDED_MODAL);
  }

  const missedThisWeek = (guardDetail.weekRoster ?? []).filter(
    (shift) => shift.state === "MISSED",
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={guard.name}
        backTo={GUARDS_PATH}
        badge={
          <StatusBadge
            status={guard.status}
            tone={status.tone}
            label={status.label}
            hasDot={status.hasDot}
          />
        }
        subtitle={subtitle}
        actions={
          <>
            <ButtonLink
              to={`tel:${guard.phone}`}
              variant="outline"
              dimension="md"
              leftSlot={() => (
                <PhoneIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Call
            </ButtonLink>
            {guard.status === "SETUP_PENDING" ? null : (
              <Button
                variant="outline"
                dimension="md"
                onClick={() => modal.open(RESET_PIN_MODAL)}
                leftSlot={() => (
                  <KeyIcon className="h-4 w-4" aria-hidden="true" />
                )}
              >
                Reset PIN
              </Button>
            )}
            <Button
              variant="outline"
              dimension="md"
              className="text-danger-fg"
              onClick={() => modal.open(REMOVE_MODAL)}
            >
              Remove
            </Button>
          </>
        }
      />

      <UnderlineTabs
        label="Guard sections"
        activeKey={tab}
        tabs={GUARD_TABS.map((guardTab) => ({
          key: guardTab,
          label: TAB_LABELS[guardTab],
          to:
            guardTab === "OVERVIEW"
              ? guardPath
              : `${guardPath}?tab=${guardTab}`,
        }))}
      />

      {tab === "OVERVIEW" ? (
        <>
          <StatCardGrid>
            {stats.entriesThisWeek === undefined ? (
              <StatCard
                icon={ArrowRightOnRectangleIcon}
                label="Entries today"
                figure={String(stats.entriesToday)}
                caption={`${stats.turnedAwayToday} turned away`}
              />
            ) : (
              <StatCard
                icon={ArrowRightOnRectangleIcon}
                label="Entries this week"
                figure={String(stats.entriesThisWeek)}
                caption={`${stats.entriesToday} today`}
              />
            )}
            <StatCard
              icon={ClockIcon}
              label="Hours this week"
              figure={String(stats.hoursThisWeek)}
              caption={
                stats.rosteredHoursThisWeek === undefined
                  ? `over ${plural(stats.shiftsThisWeek, "shift")}`
                  : `of ${stats.rosteredHoursThisWeek} on the roster`
              }
            />
            <StatCard
              icon={ExclamationTriangleIcon}
              label="Incidents raised"
              figure={String(stats.incidentsThisMonth)}
              caption="this month"
            />
            <StatCard
              icon={FingerPrintIcon}
              label="Missed sign-ins"
              figure={String(stats.missedSignIns30d ?? missedThisWeek)}
              caption={
                stats.missedSignIns30d === undefined
                  ? "this week"
                  : "last 30 days"
              }
            />
          </StatCardGrid>

          <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
            <Card isPadded={false}>
              <div className="px-5 pt-5">
                <CardHeader
                  title={shiftGateName ? `Today at ${shiftGateName}` : "Today"}
                  action={
                    <TextLink
                      to={`/gate-activity?guardId=${encodeURIComponent(guard.id)}`}
                      className="text-base"
                    >
                      Full log
                    </TextLink>
                  }
                />
              </div>
              {(guardDetail.todayLog ?? []).length === 0 ? (
                <EmptyState title="Nothing logged today" />
              ) : (
                <GuardLogTable gateActivityRows={guardDetail.todayLog ?? []} />
              )}
            </Card>

            <div className="space-y-5">
              <Card>
                <CardHeader
                  title="This week"
                  action={
                    <TextLink to="/roster" className="text-base">
                      Roster
                    </TextLink>
                  }
                />
                <GuardWeekStrip weekRoster={guardDetail.weekRoster ?? []} />
              </Card>
              <GuardProfileCard
                guardDetail={guardDetail}
                onEdit={() => drawer.open(EDIT_GUARD_DRAWER)}
                onNewSetupCode={() => void issueSetupCode()}
                isIssuingSetupCode={setupCodeRequest.isLoading}
              />
            </div>
          </div>
        </>
      ) : null}
      {tab === "GATE_LOG" ? (
        <GateLogPanel
          guardId={guard.id}
          gateActivityRows={guardDetail.todayLog ?? []}
        />
      ) : null}
      {tab === "SHIFTS" ? (
        <ShiftsPanel shifts={guardDetail.weekRoster ?? []} />
      ) : null}
      {tab === "INCIDENTS" ? (
        <IncidentsPanel incidents={guardDetail.incidents ?? []} />
      ) : null}

      <ResetPinModal
        isOpen={modal.value === RESET_PIN_MODAL}
        guard={guard}
        isOnShift={isOnShift}
        gateName={shiftGateName}
        onClose={modal.close}
        onReset={refreshGuard}
      />
      <RemoveGuardDialog
        isOpen={modal.value === REMOVE_MODAL}
        guard={guard}
        isOnShift={isOnShift}
        gateName={shiftGateName}
        onClose={modal.close}
        onRemoved={() => navigate(GUARDS_PATH)}
      />
      <GuardAddedModal
        isOpen={modal.value === GUARD_ADDED_MODAL}
        issuedCode={issuedCode}
        onClose={() => {
          setIssuedCode(null);
          modal.close();
        }}
      />
      <AddGuardDrawer
        isOpen={drawer.value === EDIT_GUARD_DRAWER}
        editedGuardId={drawer.value === EDIT_GUARD_DRAWER ? guard.id : null}
        onClose={drawer.close}
        onAdded={drawer.close}
        onSaved={() => {
          drawer.close();
          refreshGuard();
        }}
      />
    </div>
  );
};

export default GuardDetailPage;
