/** 182 · House 12 — unit detail (WebUnitDetail.dc.html): the "Money" card. */
import { LockClosedIcon } from "@heroicons/react/24/outline";
import { firstNameOf } from "@gatepass/core";
import type { UnitDetail } from "@/api/interfaces/units";
import { Callout } from "@/components/ui/callout";
import { Card, CardHeader } from "@/components/ui/card";
import {
  type KeyValueItem,
  KeyValueList,
} from "@/components/ui/key-value-list";
import { StatusBadge } from "@/components/ui/status-badge";
import { formatDate } from "@/utils/functions/format";
import {
  type BadgeContent,
  estateBillBadge,
  rentBadge,
} from "@/utils/functions/people";

interface UnitMoneyCardProps {
  money: UnitDetail["money"];
  landlordName: string | undefined;
  tenantName: string | undefined;
}

function badgeOf(badge: BadgeContent) {
  return (
    <StatusBadge status={badge.label} tone={badge.tone} label={badge.label} />
  );
}

/**
 * The estate's own bills for the unit (service charge and levies, for
 * roles with the Money area) and the rent **status**. Rent amounts never
 * reach the estate, and the note under the rows says so.
 */
const UnitMoneyCard = ({
  money,
  landlordName,
  tenantName,
}: UnitMoneyCardProps) => {
  const estateBills = [...(money.serviceCharge ?? []), ...(money.levies ?? [])];
  const rent = rentBadge(money.rent.status, money.rent.overdueDays);
  const rentLabel =
    rent && money.rent.status === "UP_TO_DATE" && money.rent.paidUntil
      ? `${rent.label} · to ${formatDate(money.rent.paidUntil)}`
      : rent?.label;

  const moneyRows: KeyValueItem[] = [
    ...estateBills.map((estateBill, billNumber) => ({
      // Two bills can share a label; the list keys its rows by label.
      label:
        estateBills.findIndex(
          (otherBill) => otherBill.label === estateBill.label,
        ) === billNumber
          ? estateBill.label
          : `${estateBill.label} (${billNumber + 1})`,
      value: badgeOf(estateBillBadge(estateBill)),
    })),
    {
      label: "Rent",
      value:
        rent && rentLabel
          ? badgeOf({ ...rent, label: rentLabel })
          : tenantName
            ? // A tenancy with no rent status yet (nothing recorded so far).
              "—"
            : "No tenancy",
    },
  ];

  const privacyNote =
    landlordName && tenantName
      ? `Rent amounts stay between ${firstNameOf(landlordName)} and ${firstNameOf(tenantName)}.`
      : "Rent amounts stay between the landlord and the tenant.";

  return (
    <Card>
      <CardHeader title="Money" />
      <KeyValueList items={moneyRows} className="-mt-2.5" />
      <Callout variant="info" icon={LockClosedIcon} className="mt-3">
        {privacyNote}
      </Callout>
    </Card>
  );
};

export default UnitMoneyCard;
