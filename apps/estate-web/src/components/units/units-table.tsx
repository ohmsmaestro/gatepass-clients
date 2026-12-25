/** 181 · Houses & units (WebProperties.dc.html): the units table. */
import { useNavigate } from "react-router-dom";
import type { UnitRow } from "@/api/interfaces/units";
import { StatusBadge } from "@/components/ui/status-badge";
import { RecordLink } from "@/components/ui/text-link";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import {
  householdSummary,
  occupancyBadge,
  rentBadge,
  serviceChargeBadge,
  unitSummary,
} from "@/utils/functions/people";

/** The headings, also drawn by the table's skeleton. */
export function unitColumnHeadings(canSeeMoney: boolean): string[] {
  return [
    "Unit",
    "Landlord",
    "Tenant",
    "Status",
    ...(canSeeMoney ? ["Service charge"] : []),
    "Rent",
    "Passes",
  ];
}

interface UnitsTableProps {
  unitRows: UnitRow[];
  /** The service-charge column is for roles with the Money area. */
  canSeeMoney: boolean;
}

const NamedCell = ({ name, detail }: { name: string; detail: string }) => (
  <>
    <p className="font-medium text-content">{name}</p>
    <p className="text-sm text-content-secondary">{detail}</p>
  </>
);

const MutedText = ({ children }: { children: string }) => (
  <span className="text-content-muted">{children}</span>
);

function landlordCell(landlord: UnitRow["landlord"]) {
  if (!landlord || landlord.inviteState === "CANCELLED") {
    return <MutedText>No landlord</MutedText>;
  }
  if (landlord.inviteState === "EXPIRED") {
    return <MutedText>Invite expired</MutedText>;
  }
  if (landlord.inviteState === "WAITING") {
    return <MutedText>Invite sent</MutedText>;
  }
  return (
    <NamedCell
      name={landlord.name}
      detail={
        landlord.identity.status === "VERIFIED"
          ? "Identity verified"
          : "Identity pending"
      }
    />
  );
}

function tenantCell(tenant: UnitRow["tenant"]) {
  if (!tenant || tenant.inviteState === "CANCELLED") {
    return "—";
  }
  if (tenant.inviteState === "WAITING" || tenant.inviteState === "EXPIRED") {
    return <MutedText>Tenant invite sent</MutedText>;
  }
  return (
    <NamedCell
      name={tenant.name}
      detail={householdSummary(tenant.people, tenant.staff)}
    />
  );
}

/**
 * Unit · Landlord · Tenant · Status · Service charge · Rent · Passes. The
 * unit's name is the link; the whole row opens the unit too. Rent is a
 * status only: the estate never sees an amount.
 */
const UnitsTable = ({ unitRows, canSeeMoney }: UnitsTableProps) => {
  const navigate = useNavigate();

  return (
    <Table>
      <caption className="sr-only">Units of this estate</caption>
      <TableHead>
        <tr>
          <TableHeadItem first>Unit</TableHeadItem>
          <TableHeadItem>Landlord</TableHeadItem>
          <TableHeadItem>Tenant</TableHeadItem>
          <TableHeadItem>Status</TableHeadItem>
          {canSeeMoney ? <TableHeadItem>Service charge</TableHeadItem> : null}
          <TableHeadItem>Rent</TableHeadItem>
          <TableHeadItem last>Passes</TableHeadItem>
        </tr>
      </TableHead>
      <TableBody>
        {unitRows.map((unitRow) => {
          const unitPath = `/units/${unitRow.id}`;
          const occupancy = occupancyBadge(unitRow.occupancy);
          const serviceCharge = unitRow.serviceCharge
            ? serviceChargeBadge(unitRow.serviceCharge)
            : null;
          const rent = rentBadge(unitRow.rentStatus);
          const isOccupied = unitRow.occupancy === "OCCUPIED";
          return (
            <TableRow key={unitRow.id} onClick={() => navigate(unitPath)}>
              <TableCell first>
                <RecordLink
                  to={unitPath}
                  onClick={(event) => event.stopPropagation()}
                >
                  {unitRow.label}
                </RecordLink>
                <p className="text-sm font-normal text-content-secondary">
                  {unitSummary(unitRow.street, unitRow.bedrooms)}
                </p>
              </TableCell>
              <TableCell>{landlordCell(unitRow.landlord)}</TableCell>
              <TableCell>{tenantCell(unitRow.tenant)}</TableCell>
              <TableCell>
                <StatusBadge
                  status={unitRow.occupancy}
                  tone={occupancy.tone}
                  label={occupancy.label}
                />
              </TableCell>
              {canSeeMoney ? (
                <TableCell>
                  {serviceCharge ? (
                    <StatusBadge
                      status={unitRow.serviceCharge?.status ?? ""}
                      tone={serviceCharge.tone}
                      label={serviceCharge.label}
                    />
                  ) : (
                    "—"
                  )}
                </TableCell>
              ) : null}
              <TableCell>
                {rent ? (
                  <StatusBadge
                    status={unitRow.rentStatus ?? ""}
                    tone={rent.tone}
                    label={rent.label}
                  />
                ) : (
                  "—"
                )}
              </TableCell>
              <TableCell last className="font-figure tabular-nums">
                {isOccupied && unitRow.activePasses !== undefined
                  ? unitRow.activePasses
                  : "—"}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
};

export default UnitsTable;
