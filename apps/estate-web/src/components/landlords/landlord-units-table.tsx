/** 186 · Emeka Okafor — landlord detail (WebLandlordDetail.dc.html): the "Units" table. */
import type { LandlordUnit } from "@/api/interfaces/landlords";
import { Avatar } from "@/components/ui/avatar";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeadItem,
  TableRow,
} from "@/components/ui/table";
import { RecordLink } from "@/components/ui/text-link";
import { formatMonthAndYear } from "@/utils/functions/format";
import { rentBadge, serviceChargeBadge } from "@/utils/functions/people";

interface LandlordUnitsTableProps {
  landlordUnits: LandlordUnit[];
  /** The service-charge column is for roles with the Money area. */
  canSeeMoney: boolean;
}

/**
 * The tenancy a unit row leads to. The contract's unit row carries no
 * tenancy id today, so the tenant is plain text; the name becomes a link
 * to the resident as soon as the platform sends one.
 */
function tenancyIdOf(landlordUnit: LandlordUnit): string | null {
  const tenancyId: unknown =
    "tenancyId" in landlordUnit ? landlordUnit.tenancyId : null;
  return typeof tenancyId === "string" && tenancyId !== "" ? tenancyId : null;
}

/**
 * Unit · Tenant · Since · Service charge · Rent. Rent is "Up to date" or
 * "Overdue N days": a status, never an amount.
 */
const LandlordUnitsTable = ({
  landlordUnits,
  canSeeMoney,
}: LandlordUnitsTableProps) => (
  <Table>
    <caption className="sr-only">Units this landlord owns</caption>
    <TableHead>
      <tr>
        <TableHeadItem first>Unit</TableHeadItem>
        <TableHeadItem>Tenant</TableHeadItem>
        <TableHeadItem>Since</TableHeadItem>
        {canSeeMoney ? <TableHeadItem>Service charge</TableHeadItem> : null}
        <TableHeadItem className="pr-5">Rent</TableHeadItem>
      </tr>
    </TableHead>
    <TableBody>
      {landlordUnits.map((landlordUnit) => {
        const serviceCharge = landlordUnit.serviceCharge
          ? serviceChargeBadge(landlordUnit.serviceCharge)
          : null;
        const rent = rentBadge(
          landlordUnit.rentStatus,
          landlordUnit.overdueDays,
        );
        const tenancyId = tenancyIdOf(landlordUnit);
        return (
          <TableRow key={landlordUnit.unitId ?? landlordUnit.label}>
            <TableCell first>
              {landlordUnit.unitId ? (
                <RecordLink to={`/units/${landlordUnit.unitId}`}>
                  {landlordUnit.label}
                </RecordLink>
              ) : (
                <span className="font-semibold text-content">
                  {landlordUnit.label}
                </span>
              )}
            </TableCell>
            <TableCell>
              {landlordUnit.tenant ? (
                <span className="flex items-center gap-2">
                  <Avatar
                    name={landlordUnit.tenant}
                    dimension="sm"
                    tone={
                      landlordUnit.rentStatus === "OVERDUE"
                        ? "danger"
                        : undefined
                    }
                  />
                  {tenancyId ? (
                    <RecordLink
                      to={`/residents/${tenancyId}`}
                      className="font-medium"
                    >
                      {landlordUnit.tenant}
                    </RecordLink>
                  ) : (
                    <span className="font-medium text-content">
                      {landlordUnit.tenant}
                    </span>
                  )}
                </span>
              ) : (
                <span className="text-content-muted">No tenant</span>
              )}
            </TableCell>
            <TableCell>
              {landlordUnit.since
                ? formatMonthAndYear(landlordUnit.since)
                : "—"}
            </TableCell>
            {canSeeMoney ? (
              <TableCell>
                {serviceCharge ? (
                  <StatusBadge
                    status={landlordUnit.serviceCharge?.status ?? ""}
                    tone={serviceCharge.tone}
                    label={serviceCharge.label}
                  />
                ) : (
                  "—"
                )}
              </TableCell>
            ) : null}
            <TableCell className="pr-5">
              {rent ? (
                <StatusBadge
                  status={landlordUnit.rentStatus ?? ""}
                  tone={rent.tone}
                  label={rent.label}
                />
              ) : (
                "—"
              )}
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  </Table>
);

export default LandlordUnitsTable;
