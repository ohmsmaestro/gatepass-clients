/** 190 · Adaeze Obi — resident detail (WebResidentDetail.dc.html): "Money with the estate". */
import type { ResidentDetail } from "@/api/interfaces/residents";
import { Card, CardHeader } from "@/components/ui/card";
import {
  type KeyValueItem,
  KeyValueList,
} from "@/components/ui/key-value-list";
import { StatusBadge } from "@/components/ui/status-badge";
import {
  type BadgeContent,
  estateBillBadge,
  rentBadge,
} from "@/utils/functions/people";

interface ResidentMoneyCardProps {
  estateBills: ResidentDetail["moneyWithEstate"];
  tenant: ResidentDetail["tenant"];
}

function badgeOf(badge: BadgeContent) {
  return (
    <StatusBadge status={badge.label} tone={badge.tone} label={badge.label} />
  );
}

/**
 * The household's bills with the estate (service charge and levies; none
 * arrive for a role without the Money area) and the rent **status**:
 * "Up to date" or "Overdue 20 days", never an amount.
 */
const ResidentMoneyCard = ({ estateBills, tenant }: ResidentMoneyCardProps) => {
  const rent = rentBadge(tenant.rentStatus, tenant.overdueDays);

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
      // A tenancy with no rent status yet has nothing recorded so far.
      value: rent ? badgeOf(rent) : "—",
    },
  ];

  return (
    <Card>
      <CardHeader title="Money with the estate" />
      <KeyValueList items={moneyRows} className="-mt-2.5" />
    </Card>
  );
};

export default ResidentMoneyCard;
