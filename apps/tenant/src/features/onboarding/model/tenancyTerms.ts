import type { Schema } from "@gatepass/api-client";
import { formatDate, formatNaira } from "@gatepass/core";
import type { KeyValueRow } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";

type TenancyInvite = Schema<"TenantTenancyInvite">;

const RENT_PER_FREQUENCY: Record<
  TenancyInvite["terms"]["frequency"],
  (amount: string) => string
> = {
  YEARLY: copy.inviteReview.perYear,
  QUARTERLY: copy.inviteReview.perQuarter,
  MONTHLY: copy.inviteReview.perMonth,
};

/** "House 12, Palm Estate" */
export function unitAndEstate(unitLabel: string, estateName?: string): string {
  return estateName ? `${unitLabel}, ${estateName}` : unitLabel;
}

/**
 * The rows of the terms card on 13: Rent, Starts, Caution deposit, Service
 * charge, Pays to. The contract gives the service charge without a period,
 * so only the amount is shown.
 */
export function tenancyTermRows(tenancyInvite: TenancyInvite): KeyValueRow[] {
  const { terms, payee } = tenancyInvite;
  return [
    {
      label: copy.inviteReview.rent,
      value: RENT_PER_FREQUENCY[terms.frequency](formatNaira(terms.rentKobo)),
      isNumeric: true,
    },
    { label: copy.inviteReview.starts, value: formatDate(terms.periodStart) },
    {
      label: copy.inviteReview.cautionDeposit,
      value: formatNaira(terms.depositKobo),
      isNumeric: true,
    },
    {
      label: copy.inviteReview.serviceCharge,
      value: formatNaira(terms.serviceChargeKobo),
      isNumeric: true,
    },
    {
      label: copy.inviteReview.paysTo,
      value: `${payee.bank} •••• ${payee.last4}`,
    },
  ];
}
