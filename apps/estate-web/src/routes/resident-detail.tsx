/** 190 · Adaeze Obi — resident detail (WebResidentDetail.dc.html) */
import { ChatBubbleLeftIcon, PhoneIcon } from "@heroicons/react/24/outline";
import { firstNameOf } from "@gatepass/core";
import { useParams } from "react-router-dom";
import { getResidentApi } from "@/api/residents";
import { getUnitApi } from "@/api/units";
import { useCan } from "@/components/hooks/use-can";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRecordCrumb } from "@/components/hooks/use-record-crumb";
import PageHeader from "@/components/layout/page-header";
import GateAccessCard from "@/components/residents/gate-access-card";
import HouseholdTable from "@/components/residents/household-table";
import PassTiles from "@/components/residents/pass-tiles";
import PauseAccessModal from "@/components/residents/pause-access-modal";
import PausedBanner from "@/components/residents/paused-banner";
import ResidentMoneyCard from "@/components/residents/resident-money-card";
import ResumeAccessDialog from "@/components/residents/resume-access-dialog";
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
import { formatPhone } from "@/utils/functions/format";
import {
  residentDetailStatus,
  residentStatusBadge,
  residentSubtitle,
  unitLabelAsDrawn,
} from "@/utils/functions/residents";

const RESIDENTS_PATH = "/residents";
const PAUSE_MODAL = "pause";
const RESUME_MODAL = "resume";

const DetailSkeleton = () => (
  <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
    <Card>
      <SkeletonRows rows={5} label="Loading the resident" />
    </Card>
    <Card>
      <SkeletonRows rows={4} label="Loading the resident’s details" />
    </Card>
  </div>
);

/**
 * One tenant household, read-only: its members and staff with their gate
 * access, its passes this month, contact, the estate's bills and rent
 * **status**. The estate's one lever is pausing the household's gate
 * access (`?modal=pause`) and resuming it (`?modal=resume`); an ended
 * tenancy and an invite still waiting carry no gate access card.
 */
const ResidentDetail = () => {
  const { tenancyId = "" } = useParams();
  const modal = useOverlay("modal");
  const canSeeGates = useCan("GATES");
  const residentRequest = useFetcher(getResidentApi, { tenancyId }, [
    "tenancyId",
  ]);
  const residentDetail = residentRequest.response;
  const tenant = residentDetail?.tenant;
  useRecordCrumb("Residents", RESIDENTS_PATH, tenant?.name);

  /*
   * The resident carries no count of active passes: the pause modal reads
   * it from the household's unit, and only while it is open.
   */
  const isPauseRequested = modal.value === PAUSE_MODAL;
  const unitRequest = useFetcher(
    getUnitApi,
    { unitId: isPauseRequested && tenant ? tenant.unitId : "" },
    ["unitId"],
  );

  function refreshResident() {
    void residentRequest.makeRequest();
  }

  if (!residentDetail || !tenant) {
    const { error } = residentRequest;
    return (
      <div className="space-y-5">
        <PageHeader title="Resident" backTo={RESIDENTS_PATH} />
        {error ? (
          <Card isPadded={false}>
            {error.status === 404 ? (
              <EmptyState
                title="This resident isn’t on the list"
                description="The tenancy may have been removed, or the link is wrong."
                action={
                  <ButtonLink
                    to={RESIDENTS_PATH}
                    variant="outline"
                    dimension="md"
                  >
                    Back to Residents
                  </ButtonLink>
                }
              />
            ) : (
              <ErrorState
                message={
                  isAccessDeniedError(error)
                    ? NO_PERMISSION_MESSAGE
                    : "We couldn’t load this resident."
                }
                onRetry={refreshResident}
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

  const { household, staff, contact } = residentDetail;
  const residentStatus = residentDetailStatus(residentDetail);
  const status = residentStatusBadge(residentStatus);
  const livesHere = residentStatus === "ACTIVE" || residentStatus === "PAUSED";
  const activeSuspension =
    residentStatus === "PAUSED" ? (residentDetail.suspension ?? null) : null;
  const tenantFirstName = firstNameOf(tenant.name);
  const unitPath = `/units/${tenant.unitId}`;
  const unitActivePasses =
    unitRequest.response?.unit.id === tenant.unitId
      ? unitRequest.response.gateAccess.activePasses
      : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        title={tenant.name}
        backTo={RESIDENTS_PATH}
        badge={
          <StatusBadge
            status={residentStatus}
            tone={status.tone}
            label={status.label}
            hasDot={status.hasDot}
          />
        }
        subtitle={residentSubtitle(tenant, residentStatus)}
        actions={
          <>
            {contact.phone ? (
              <ButtonLink
                to={`tel:${contact.phone}`}
                variant="outline"
                dimension="md"
                leftSlot={() => (
                  <PhoneIcon className="h-4 w-4" aria-hidden="true" />
                )}
              >
                Call
              </ButtonLink>
            ) : null}
            {livesHere ? (
              <ButtonLink
                to={`/announcements?unitId=${encodeURIComponent(tenant.unitId)}`}
                variant="outline"
                dimension="md"
                leftSlot={() => (
                  <ChatBubbleLeftIcon className="h-4 w-4" aria-hidden="true" />
                )}
              >
                Message
              </ButtonLink>
            ) : null}
          </>
        }
      />

      {activeSuspension ? <PausedBanner suspension={activeSuspension} /> : null}

      <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card isPadded={false}>
            <div className="px-5 pt-5">
              <CardHeader
                title="Household & staff"
                subtitle={`Added by ${tenantFirstName} in the tenant app`}
              />
            </div>
            {household.length + staff.length > 0 ? (
              <HouseholdTable household={household} staff={staff} />
            ) : (
              <p className="px-5 pb-5 text-base text-content-secondary">
                {livesHere
                  ? `${tenantFirstName} hasn’t added household members or staff yet.`
                  : "No household members or staff."}
              </p>
            )}
          </Card>
          <Card>
            <CardHeader
              title="Passes this month"
              action={
                canSeeGates ? (
                  <TextLink
                    to={`/gate-activity?unitId=${encodeURIComponent(tenant.unitId)}`}
                    className="text-base"
                  >
                    Gate log
                  </TextLink>
                ) : undefined
              }
            />
            <PassTiles passCounts={residentDetail.passesThisMonth} />
          </Card>
        </div>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Contact" />
            <KeyValueList
              className="-mt-2.5"
              items={[
                {
                  label: "Phone",
                  value: contact.phone ? (
                    <span className="font-figure tabular-nums">
                      {formatPhone(contact.phone)}
                    </span>
                  ) : (
                    "—"
                  ),
                },
                { label: "Email", value: contact.email ?? "Not given" },
                {
                  label: "Unit",
                  value: (
                    <TextLink to={unitPath}>
                      {unitLabelAsDrawn(tenant.unitLabel)}
                    </TextLink>
                  ),
                },
                { label: "Landlord", value: tenant.landlordName ?? "—" },
              ]}
            />
          </Card>
          <ResidentMoneyCard
            estateBills={residentDetail.moneyWithEstate}
            tenant={tenant}
          />
          {livesHere ? (
            <GateAccessCard
              isPaused={activeSuspension !== null}
              onPause={() => modal.open(PAUSE_MODAL)}
              onResume={() => modal.open(RESUME_MODAL)}
            />
          ) : null}
        </div>
      </div>

      <PauseAccessModal
        isOpen={isPauseRequested && residentStatus === "ACTIVE"}
        tenant={tenant}
        activePasses={unitActivePasses}
        onClose={modal.close}
        onPaused={() => {
          modal.close();
          refreshResident();
        }}
        onAlreadyPaused={() => {
          modal.close();
          refreshResident();
        }}
      />
      <ResumeAccessDialog
        isOpen={modal.value === RESUME_MODAL && activeSuspension !== null}
        tenant={tenant}
        suspensionId={activeSuspension?.id ?? null}
        onClose={modal.close}
        onResumed={() => {
          modal.close();
          refreshResident();
        }}
      />
    </div>
  );
};

export default ResidentDetail;
