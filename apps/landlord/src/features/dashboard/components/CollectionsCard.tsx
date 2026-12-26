import type { Schema } from "@gatepass/api-client";
import { formatDayAndDate, formatNaira, percentOf } from "@gatepass/core";
import {
  AppText,
  HeroCard,
  InsetLinkRow,
  SegmentedProgressBar,
  useTheme,
} from "@gatepass/mobile-ui";
import { coreColors, radii, statusColors } from "@gatepass/tokens";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import {
  HeroAmount,
  collectionSegments,
  formatCycleLabel,
} from "../../portfolio";

interface CollectionsCardProps {
  dashboard: Schema<"LandlordDashboard">;
  /** The cycle's money; the card is not drawn for a role that gets none. */
  collectedKobo: number;
  expectedKobo: number;
  onLedgerPress: () => void;
  /** Leave out for a role that does not manage payouts: the row is removed. */
  onNextPayoutPress?: () => void;
}

/**
 * The collections hero of 111: collected against expected for the cycle,
 * the three-part bar with its legend, and the next payout.
 */
export function CollectionsCard({
  dashboard,
  collectedKobo,
  expectedKobo,
  onLedgerPress,
  onNextPayoutPress,
}: CollectionsCardProps) {
  const cycleLabel = formatCycleLabel(dashboard.cycle);
  const { paid, partPaid, owing, occupied } = dashboard.units;
  return (
    <HeroCard accessibilityLabel={copy.s111.collections}>
      <View style={styles.labelRow}>
        <AppText variant="label" weight="medium" tone="secondary">
          {cycleLabel
            ? copy.s111.collectedCycle(cycleLabel)
            : copy.s111.collected}
        </AppText>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={copy.s111.ledger}
          hitSlop={14}
          onPress={onLedgerPress}
        >
          <AppText variant="label" weight="semiBold">
            {`${copy.s111.ledger} ›`}
          </AppText>
        </Pressable>
      </View>
      <HeroAmount
        amountKobo={collectedKobo}
        percent={percentOf(collectedKobo, expectedKobo)}
      />
      <AppText variant="label" tone="secondary">
        {copy.s111.expectedFrom(formatNaira(expectedKobo), occupied)}
      </AppText>
      <SegmentedProgressBar
        accessibilityLabel={copy.s111.barLabel(paid, partPaid, owing)}
        segments={collectionSegments(
          collectedKobo,
          expectedKobo,
          dashboard.dueThisCycle,
        )}
      />
      <View
        style={styles.legend}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <LegendItem color={coreColors.lime} label={copy.s111.paidCount(paid)} />
        <LegendItem
          color={statusColors.check.border}
          label={copy.s111.partPaidCount(partPaid)}
        />
        <LegendItem label={copy.s111.owingCount(owing)} />
      </View>
      {dashboard.nextPayout && onNextPayoutPress ? (
        <InsetLinkRow
          icon="bank"
          title={copy.s111.nextPayoutTo(dashboard.nextPayout.bankMasked)}
          detail={copy.s111.nextPayoutDetail(
            formatNaira(dashboard.nextPayout.amountKobo),
            formatDayAndDate(dashboard.nextPayout.on),
          )}
          onPress={onNextPayoutPress}
        />
      ) : null}
    </HeroCard>
  );
}

interface LegendItemProps {
  /** Dot colour; the dark "owing" segment when left out. */
  color?: string;
  label: string;
}

function LegendItem({ color, label }: LegendItemProps) {
  const theme = useTheme();
  return (
    <View style={styles.legendItem}>
      <View
        style={[
          styles.legendDot,
          {
            backgroundColor: color ?? theme.colors.surfaceAlternate,
            borderColor: color ?? theme.colors.textPlaceholder,
          },
        ]}
      />
      <AppText variant="meta" tone="secondary">
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 14 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
});
