/** 190 · Adaeze Obi — resident detail (WebResidentDetail.dc.html): "Household & staff". */
import type { HouseholdMember, HouseholdStaff } from "@/api/interfaces/units";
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
import type { BadgeContent } from "@/utils/functions/people";
import {
  accessRuleLabel,
  householdMemberBadge,
  householdMemberDescription,
  staffPresenceBadge,
  staffScheduleText,
} from "@/utils/functions/residents";
import type { StatusTone } from "@/utils/functions/status";

interface HouseholdTableProps {
  household: HouseholdMember[];
  staff: HouseholdStaff[];
}

interface PersonCellProps {
  name: string;
  description: string;
  tone?: StatusTone;
}

const PersonCell = ({ name, description, tone }: PersonCellProps) => (
  <span className="flex items-center gap-2.5">
    <Avatar name={name} dimension="md" tone={tone} />
    <span className="min-w-0">
      <span className="block font-semibold text-content">{name}</span>
      {description ? (
        <span className="block text-sm font-normal text-content-secondary">
          {description}
        </span>
      ) : null}
    </span>
  </span>
);

function badgeOf(status: string, badge: BadgeContent) {
  return (
    <StatusBadge
      status={status}
      tone={badge.tone}
      label={badge.label}
      hasDot={badge.hasDot}
    />
  );
}

/**
 * Person · Type · Gate access · Status, read-only: the tenant adds the
 * household and staff in the tenant app. Household phones are masked by
 * the platform; staff carry their schedule and whether they are inside.
 */
const HouseholdTable = ({ household, staff }: HouseholdTableProps) => (
  <Table>
    <caption className="sr-only">Household members and staff</caption>
    <TableHead>
      <tr>
        <TableHeadItem first>Person</TableHeadItem>
        <TableHeadItem>Type</TableHeadItem>
        <TableHeadItem>Gate access</TableHeadItem>
        <TableHeadItem className="pr-5">Status</TableHeadItem>
      </tr>
    </TableHead>
    <TableBody>
      {household.map((householdMember, memberNumber) => (
        <TableRow key={`household-${householdMember.name}-${memberNumber}`}>
          <TableCell first>
            <PersonCell
              name={householdMember.name}
              description={householdMemberDescription(householdMember)}
            />
          </TableCell>
          <TableCell>Household</TableCell>
          <TableCell>{accessRuleLabel(householdMember.accessRule)}</TableCell>
          <TableCell className="pr-5">
            {badgeOf(
              householdMember.status,
              householdMemberBadge(householdMember.status),
            )}
          </TableCell>
        </TableRow>
      ))}
      {staff.map((staffMember, staffNumber) => (
        <TableRow key={`staff-${staffMember.name}-${staffNumber}`}>
          <TableCell first>
            <PersonCell
              name={staffMember.name}
              description={staffMember.roleLabel}
              tone="purple"
            />
          </TableCell>
          <TableCell>Staff</TableCell>
          <TableCell>{staffScheduleText(staffMember.schedule)}</TableCell>
          <TableCell className="pr-5">
            {badgeOf(
              staffMember.presence,
              staffPresenceBadge(staffMember.presence),
            )}
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
);

export default HouseholdTable;
