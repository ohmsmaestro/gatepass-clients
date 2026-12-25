/** 186 · Emeka Okafor — landlord detail (WebLandlordDetail.dc.html) */
import {
  ChatBubbleLeftIcon,
  LockClosedIcon,
  PhoneIcon,
} from "@heroicons/react/24/outline";
import { firstNameOf, plural } from "@gatepass/core";
import { useNavigate, useParams } from "react-router-dom";
import type { LandlordDetail as LandlordDetailResponse } from "@/api/interfaces/landlords";
import { getLandlordApi, getLandlordsApi } from "@/api/landlords";
import { useCan } from "@/components/hooks/use-can";
import { useFetcher } from "@/components/hooks/use-fetcher";
import { useOverlay } from "@/components/hooks/use-overlay";
import { useRecordCrumb } from "@/components/hooks/use-record-crumb";
import AssignUnitsModal from "@/components/landlords/assign-units-modal";
import CancelInviteDialog from "@/components/landlords/cancel-invite-dialog";
import LandlordUnitsTable from "@/components/landlords/landlord-units-table";
import {
  copyInviteLink,
  useResendInvite,
} from "@/components/landlords/use-invite-actions";
import PageHeader from "@/components/layout/page-header";
import { NotifyError, NotifySuccess } from "@/components/toast/toast";
import { ActionMenu } from "@/components/ui/action-menu";
import { ButtonLink } from "@/components/ui/button-link";
import { Callout } from "@/components/ui/callout";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { KeyValueList } from "@/components/ui/key-value-list";
import { SkeletonRows } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import type { TableItemAction } from "@/components/ui/table-item-menu";
import { Timeline } from "@/components/ui/timeline";
import LiveCountsContext from "@/context/live-counts-context";
import {
  NO_PERMISSION_MESSAGE,
  isAccessDeniedError,
} from "@/utils/functions/conflict";
import {
  formatAmount,
  formatDate,
  formatPhone,
} from "@/utils/functions/format";
import {
  identityBadge,
  joinedOnLabel,
  landlordStatusBadge,
} from "@/utils/functions/people";

const LANDLORDS_PATH = "/landlords";
const CANCEL_INVITE_MODAL = "cancel-invite";
const ASSIGN_UNITS_MODAL = "assign-units";

/** "2 units · both occupied", "3 units · 2 occupied · 1 vacant". */
function unitsSummary(landlordUnits: LandlordDetailResponse["units"]): string {
  const unitCount = landlordUnits.length;
  const occupiedCount = landlordUnits.filter(
    (landlordUnit) => landlordUnit.tenant !== null,
  ).length;
  const countText = plural(unitCount, "unit");
  if (unitCount === 0) {
    return "No units";
  }
  if (occupiedCount === unitCount) {
    return unitCount === 1
      ? `${countText} · occupied`
      : `${countText} · ${unitCount === 2 ? "both" : "all"} occupied`;
  }
  if (occupiedCount === 0) {
    return `${countText} · vacant`;
  }
  return `${countText} · ${occupiedCount} occupied · ${unitCount - occupiedCount} vacant`;
}

async function copyPhoneNumber(phone: string) {
  try {
    await navigator.clipboard.writeText(phone);
    NotifySuccess("Phone number copied");
  } catch {
    NotifyError("We couldn’t copy the phone number.");
  }
}

const DetailSkeleton = () => (
  <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
    <Card>
      <SkeletonRows rows={5} label="Loading the landlord" />
    </Card>
    <Card>
      <SkeletonRows rows={4} label="Loading the landlord’s details" />
    </Card>
  </div>
);

/**
 * One landlord, read-only: their units and tenants, the estate-side
 * service charge, rent **status**, contact and history. Payout details
 * and rent amounts never reach the estate. A landlord who has not joined
 * carries the invite actions under "More".
 */
const LandlordDetail = () => {
  const { landlordId = "" } = useParams();
  const navigate = useNavigate();
  const modal = useOverlay("modal");
  const canSeeMoney = useCan("MONEY");
  const canManagePeople = useCan("PEOPLE");
  const { refreshLiveCounts } = LiveCountsContext.useContainer();
  const landlordRequest = useFetcher(getLandlordApi, { landlordId }, [
    "landlordId",
  ]);
  const landlord = landlordRequest.response;
  useRecordCrumb("Landlords", LANDLORDS_PATH, landlord?.name);

  /*
   * The detail carries no invite: for a landlord who has not joined, the
   * invite (its id, link and state) is read from the list's row.
   */
  const invitedPhone =
    landlord?.status === "INVITED" ? landlord.contact.phone : "";
  const inviteRowRequest = useFetcher(
    getLandlordsApi,
    {
      tab: "INVITES" as const,
      search: invitedPhone,
      sort: "name" as const,
      page: 1,
    },
    ["search"],
  );
  const inviteRow =
    landlord?.status === "INVITED"
      ? inviteRowRequest.response?.items.find(
          (landlordRow) => landlordRow.id === landlord.id,
        )
      : undefined;
  const invite = inviteRow?.invite;

  function refreshLandlord() {
    void landlordRequest.makeRequest();
  }

  const { resendingInviteId, resendInvite } = useResendInvite(() => {
    void inviteRowRequest.makeRequest();
  });

  if (!landlord) {
    const { error } = landlordRequest;
    return (
      <div className="space-y-5">
        <PageHeader title="Landlord" backTo={LANDLORDS_PATH} />
        {error ? (
          <Card isPadded={false}>
            {error.status === 404 ? (
              <EmptyState
                title="This landlord isn’t on the list"
                description="Their invite may have been cancelled, or the link is wrong."
                action={
                  <ButtonLink
                    to={LANDLORDS_PATH}
                    variant="outline"
                    dimension="md"
                  >
                    Back to Landlords
                  </ButtonLink>
                }
              />
            ) : (
              <ErrorState
                message={
                  isAccessDeniedError(error)
                    ? NO_PERMISSION_MESSAGE
                    : "We couldn’t load this landlord."
                }
                onRetry={refreshLandlord}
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

  const hasJoined = landlord.status !== "INVITED";
  const firstName = firstNameOf(landlord.name);
  const status = landlordStatusBadge(
    landlord.status,
    inviteRow?.invitedDaysAgo ?? null,
    invite?.status,
  );
  const identity = identityBadge(landlord.contact.identity);
  const { caretaker } = landlord.contact;
  const unitCountText = plural(landlord.units.length, "unit");

  const messageParameters = new URLSearchParams();
  for (const landlordUnit of landlord.units) {
    if (landlordUnit.unitId) {
      messageParameters.append("unitId", landlordUnit.unitId);
    }
  }

  const moreActions: TableItemAction[] = invite
    ? [
        {
          label: "Resend invite",
          onSelect: () => void resendInvite(invite.id),
          disabled: resendingInviteId === invite.id,
        },
        ...(invite.status === "WAITING"
          ? [
              {
                label: "Copy invite link",
                onSelect: () => void copyInviteLink(invite.url),
              },
            ]
          : []),
        {
          label: "Cancel invite",
          onSelect: () =>
            modal.open(CANCEL_INVITE_MODAL, { inviteId: invite.id }),
          tone: "danger",
        },
      ]
    : [
        ...(hasJoined && landlord.status !== "CLOSED" && canManagePeople
          ? [
              {
                label: "Add units",
                onSelect: () => modal.open(ASSIGN_UNITS_MODAL),
              },
            ]
          : []),
        {
          label: "Copy phone number",
          onSelect: () => void copyPhoneNumber(landlord.contact.phone),
        },
      ];

  // Oldest first, as the timeline is drawn.
  const historyItems = [...landlord.history]
    .sort(
      (firstEntry, secondEntry) =>
        new Date(firstEntry.at).getTime() - new Date(secondEntry.at).getTime(),
    )
    .map((historyEntry, entryNumber) => ({
      key: `${historyEntry.at}-${entryNumber}`,
      title: historyEntry.text,
      time: formatDate(historyEntry.at),
    }));

  return (
    <div className="space-y-5">
      <PageHeader
        title={landlord.name}
        backTo={LANDLORDS_PATH}
        badge={
          <StatusBadge
            status={landlord.status}
            tone={status.tone}
            label={status.label}
            hasDot={status.hasDot}
          />
        }
        subtitle={
          hasJoined && landlord.joinedOn
            ? `Landlord · ${unitCountText} · joined by invite on ${formatDate(landlord.joinedOn)}`
            : `Landlord · ${unitCountText} · invited, not joined yet`
        }
        actions={
          <>
            <ButtonLink
              to={`tel:${landlord.contact.phone}`}
              variant="outline"
              dimension="md"
              leftSlot={() => (
                <PhoneIcon className="h-4 w-4" aria-hidden="true" />
              )}
            >
              Call
            </ButtonLink>
            {hasJoined ? (
              <ButtonLink
                to={`/announcements?${messageParameters.toString()}`}
                variant="outline"
                dimension="md"
                leftSlot={() => (
                  <ChatBubbleLeftIcon className="h-4 w-4" aria-hidden="true" />
                )}
              >
                Message
              </ButtonLink>
            ) : null}
            <ActionMenu label="More" actions={moreActions} />
          </>
        }
      />

      <div className="grid items-start gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          <Card isPadded={false}>
            <div className="px-5 pt-5">
              <CardHeader
                title="Units"
                subtitle={unitsSummary(landlord.units)}
              />
            </div>
            {landlord.units.length > 0 ? (
              <LandlordUnitsTable
                landlordUnits={landlord.units}
                canSeeMoney={canSeeMoney}
              />
            ) : (
              <p className="px-5 pb-5 text-base text-content-secondary">
                No unit is linked to this landlord.
              </p>
            )}
          </Card>
          <Card>
            <CardHeader title="History" />
            {historyItems.length > 0 ? (
              <Timeline items={historyItems} />
            ) : (
              <p className="text-base text-content-secondary">
                Nothing has happened yet.
              </p>
            )}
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
                  value: (
                    <span className="font-figure tabular-nums">
                      {formatPhone(landlord.contact.phone)}
                    </span>
                  ),
                },
                {
                  label: "Email",
                  value: landlord.contact.email ?? "Not given",
                },
                {
                  label: "Identity",
                  value: identity ? (
                    <StatusBadge
                      status={landlord.contact.identity.status}
                      tone={identity.tone}
                      label={identity.label}
                    />
                  ) : (
                    "Checked when they join"
                  ),
                },
                {
                  label: "Caretaker",
                  value: caretaker
                    ? `${caretaker.name} · ${caretaker.phoneMasked}`
                    : "None",
                },
              ]}
            />
          </Card>
          <Card>
            <CardHeader title="With the estate" />
            <KeyValueList
              className="-mt-2.5"
              items={[
                ...(canSeeMoney
                  ? [
                      {
                        label: "Vacant-unit service charge",
                        value:
                          landlord.withEstate.vacantUnitChargeKobo > 0
                            ? `${formatAmount(landlord.withEstate.vacantUnitChargeKobo)} owed`
                            : "None owed",
                      },
                    ]
                  : []),
                { label: "Joined", value: joinedOnLabel(landlord.joinedOn) },
                {
                  label: "Invited by",
                  value: landlord.withEstate.invitedBy ?? "—",
                },
              ]}
            />
            <Callout variant="info" icon={LockClosedIcon} className="mt-3">
              Payout details and rent amounts stay private to {firstName} and
              their tenants.
            </Callout>
          </Card>
        </div>
      </div>

      <AssignUnitsModal
        isOpen={modal.value === ASSIGN_UNITS_MODAL && hasJoined}
        landlordId={landlord.id}
        landlordName={landlord.name}
        onClose={modal.close}
        onAssigned={() => {
          modal.close();
          refreshLandlord();
          refreshLiveCounts();
        }}
      />
      <CancelInviteDialog
        isOpen={modal.value === CANCEL_INVITE_MODAL && invite !== undefined}
        inviteId={invite?.id ?? null}
        landlordName={landlord.name}
        onClose={modal.close}
        onCancelled={() => {
          refreshLiveCounts();
          navigate(LANDLORDS_PATH);
        }}
      />
    </div>
  );
};

export default LandlordDetail;
