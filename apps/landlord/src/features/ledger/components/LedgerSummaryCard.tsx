import {
  AppText,
  HeroCard,
  MoneyText,
  SegmentedProgressBar,
} from "@gatepass/mobile-ui";
import { radii, statusColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { HeroAmount } from "../../portfolio";
import { type LedgerSummary, presentLedgerSummary } from "../model/ledgerList";

interface LedgerSummaryCardProps {
  summary: LedgerSummary;
}

/**
 * The dark "Cycle summary" card of 128: collected so far with its
 * percentage, the three-part bar (lime collected, amber awaiting tenant,
 * dark outstanding), then what is outstanding and what awaits a tenant.
 */
export function LedgerSummaryCard({ summary }: LedgerSummaryCardProps) {
  const { percentCollected, segments } = presentLedgerSummary(summary);
  return (
    <HeroCard accessibilityLabel={copy.s128.cycleSummary}>
      <AppText variant="label" weight="medium" tone="secondary">
        {copy.s128.collectedSoFar}
      </AppText>
      <HeroAmount
        amountKobo={summary.collectedKobo}
        percent={percentCollected}
      />
      <SegmentedProgressBar
        accessibilityLabel={copy.s128.percentCollected(percentCollected)}
        segments={segments}
      />
      <View style={styles.totals}>
        <View style={styles.total}>
          <AppText variant="meta" tone="secondary">
            {copy.s128.outstanding}
          </AppText>
          <MoneyText amountKobo={summary.outstandingKobo} />
        </View>
        <View style={styles.total}>
          <View style={styles.awaitingLabel}>
            <View
              style={[
                styles.dot,
                { backgroundColor: statusColors.check.border },
              ]}
            />
            <AppText variant="meta" tone="secondary">
              {copy.s128.awaitingTenant}
            </AppText>
          </View>
          <MoneyText amountKobo={summary.awaitingTenantKobo} />
        </View>
      </View>
    </HeroCard>
  );
}

const styles = StyleSheet.create({
  totals: { flexDirection: "row", gap: 16 },
  total: { flex: 1, gap: 2 },
  awaitingLabel: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: radii.pill },
});
