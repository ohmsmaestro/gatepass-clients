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

/** "Landlord · BVN verified" under the landlord's name on 13. */
export function landlordVerificationLabel(
  landlord: TenancyInvite["landlord"],
): string {
  if (!landlord.verified) {
    return copy.inviteReview.landlord;
  }
  return landlord.verifiedBy
    ? copy.inviteReview.landlordVerifiedBy[landlord.verifiedBy]
    : copy.inviteReview.landlordVerified;
}

/**
 * The rows of the terms card on 13: Rent, Starts, Caution deposit, Service
 * charge, Pays to. The service charge of the contract is the amount for a
 * quarter. "Pays to" says so when the landlord has no payout account yet.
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
      value: copy.inviteReview.perQuarter(formatNaira(terms.serviceChargeKobo)),
      isNumeric: true,
    },
    {
      label: copy.inviteReview.paysTo,
      value:
        payee.bank && payee.last4
          ? `${payee.bank} •••• ${payee.last4}`
          : copy.inviteReview.payeeNotSet,
    },
  ];
}
