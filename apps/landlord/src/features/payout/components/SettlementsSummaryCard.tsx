import { AppText, HeroCard, MoneyText, StatusPill } from "@gatepass/mobile-ui";
import { copy } from "../../../shared/copy/en";

interface SettlementsSummaryCardProps {
  /** "December" */
  monthName: string;
  paidOutKobo: number;
  /** "Next: ₦600,000 tomorrow"; left out when nothing is next. */
  nextPayoutText?: string;
}

/** The dark card of 135: the month's total paid out and the next payout. */
export function SettlementsSummaryCard({
  monthName,
  paidOutKobo,
  nextPayoutText,
}: SettlementsSummaryCardProps) {
  const label = copy.s135.paidOutIn(monthName);
  return (
    <HeroCard accessibilityLabel={label}>
      <AppText variant="label" weight="medium" tone="secondary">
        {label}
      </AppText>
      <MoneyText
        amountKobo={paidOutKobo}
        dimension="hero"
        adjustsFontSizeToFit
        numberOfLines={1}
      />
      {nextPayoutText ? (
        <StatusPill tone="lime" label={nextPayoutText} />
      ) : null}
    </HeroCard>
  );
}
