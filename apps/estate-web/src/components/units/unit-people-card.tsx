/** 182 · House 12 — unit detail (WebUnitDetail.dc.html): the "People" card. */
import { PlusIcon } from "@heroicons/react/20/solid";
import { firstNameOf } from "@gatepass/core";
import type { ReactNode } from "react";
import type { UnitDetail } from "@/api/interfaces/units";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button-link";
import { Card, CardHeader } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordLink } from "@/components/ui/text-link";
import { formatMonthAndYear, formatPhone } from "@/utils/functions/format";
import { staffScheduleText } from "@/utils/functions/residents";
import type { StatusTone } from "@/utils/functions/status";

interface UnitPeopleCardProps {
  unitId: string;
  people: UnitDetail["people"];
}

interface PersonRowProps {
  name: string;
  /** Where the name leads; household and staff rows are not links. */
  to?: string;
  description: string;
  role: string;
  tone: StatusTone;
}

const PersonRow = ({ name, to, description, role, tone }: PersonRowProps) => (
  <li className="flex items-center gap-3 border-b border-line-soft py-3 last:border-b-0">
    <Avatar name={name} dimension="md" tone={tone} />
    <div className="min-w-0 flex-1">
      {to ? (
        <RecordLink to={to}>{name}</RecordLink>
      ) : (
        <p className="font-semibold text-content">{name}</p>
      )}
      <p className="truncate text-sm text-content-secondary">{description}</p>
    </div>
    <StatusBadge status={role} tone={tone} label={role} />
  </li>
);

const EmptyPersonRow = ({
  children,
  action,
}: {
  children: string;
  action?: ReactNode;
}) => (
  <li className="flex items-center justify-between gap-3 border-b border-line-soft py-3 text-base text-content-secondary last:border-b-0">
    {children}
    {action}
  </li>
);

function landlordDescription(
  landlord: NonNullable<UnitDetail["people"]["landlord"]>,
): string {
  const identityText =
    landlord.status === "INVITED"
      ? "invited, not joined yet"
      : landlord.identity.status === "VERIFIED"
        ? "identity verified"
        : "identity pending";
  return [
    "Landlord",
    identityText,
    landlord.phone && formatPhone(landlord.phone),
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * Who is attached to the unit, read-only: the estate invites the landlord,
 * the landlord invites the tenant, and the tenant adds the household and
 * staff. A vacant unit says who is missing and, with no landlord, offers
 * the invite.
 */
const UnitPeopleCard = ({ unitId, people }: UnitPeopleCardProps) => {
  const { landlord, tenant, household, staff } = people;
  const landlordFirstName = landlord ? firstNameOf(landlord.name) : null;
  const tenantFirstName = tenant ? firstNameOf(tenant.name) : null;
  const hasTenant = tenant !== null && tenant.inviteState !== "CANCELLED";
  const isTenantWaiting =
    tenant?.inviteState === "WAITING" || tenant?.inviteState === "EXPIRED";

  function tenantDescription(): string {
    const invitedBy = landlordFirstName
      ? `invited by ${landlordFirstName}`
      : null;
    if (isTenantWaiting) {
      return ["Tenant invite sent", invitedBy].filter(Boolean).join(" · ");
    }
    return [
      tenant?.since
        ? `Tenant since ${formatMonthAndYear(tenant.since)}`
        : "Tenant",
      invitedBy,
    ]
      .filter(Boolean)
      .join(" · ");
  }

  return (
    <Card>
      <CardHeader title="People" subtitle="From the landlord and tenant apps" />
      <ul className="-my-3">
        {landlord ? (
          <PersonRow
            name={landlord.name}
            to={`/landlords/${landlord.id}`}
            description={landlordDescription(landlord)}
            role="Landlord"
            tone="neutral"
          />
        ) : (
          <EmptyPersonRow
            action={
              <ButtonLink
                to={`/landlords?modal=invite&unitId=${encodeURIComponent(unitId)}`}
                variant="outline"
                dimension="md"
                leftSlot={() => (
                  <PlusIcon className="h-4 w-4" aria-hidden="true" />
                )}
              >
                Invite a landlord
              </ButtonLink>
            }
          >
            No landlord yet
          </EmptyPersonRow>
        )}
        {hasTenant && tenant ? (
          <PersonRow
            name={tenant.name}
            to={isTenantWaiting ? undefined : `/residents/${tenant.tenancyId}`}
            description={tenantDescription()}
            role="Tenant"
            tone="info"
          />
        ) : landlord ? (
          <EmptyPersonRow>
            No tenant · the landlord invites tenants
          </EmptyPersonRow>
        ) : null}
        {household.map((householdMember) => (
          <PersonRow
            key={`household-${householdMember.name}`}
            name={householdMember.name}
            description={[
              householdMember.type,
              tenantFirstName ? `added by ${tenantFirstName}` : null,
            ]
              .filter(Boolean)
              .join(" · ")}
            role="Household"
            tone="neutral"
          />
        ))}
        {staff.map((staffMember) => (
          <PersonRow
            key={`staff-${staffMember.name}`}
            name={staffMember.name}
            description={`${staffMember.roleLabel} · ${staffScheduleText(staffMember.schedule)}`}
            role="Staff"
            tone="purple"
          />
        ))}
      </ul>
    </Card>
  );
};

export default UnitPeopleCard;
