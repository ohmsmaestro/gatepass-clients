import { formatDate, formatDayAndMonth } from "@gatepass/core";
import {
  AppText,
  HeroCard,
  MoneyText,
  SegmentedProgressBar,
  TextLink,
  useTheme,
} from "@gatepass/mobile-ui";
import { coreColors, onDarkColors, textColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import { type Home, rentPeriodProgress } from "../model/homeView";

interface RentCardProps {
  rent: NonNullable<Home["rent"]>;
  onTenancyPress: () => void;
  onPayRentPress: () => void;
  /** "Hide balances on home": the amount reads "••••" until tapped. */
  isAmountMasked?: boolean;
  onRevealPress?: () => void;
}

/**
 * Rent card of Home (16): the year's rent, the due date and the landlord,
 * a lime "days left" badge, the rent period as four quarter segments and
 * "Pay rent →". Shown
 * to the tenant only; the platform leaves `rent` out for household members.
 */
export function RentCard({
  rent,
  onTenancyPress,
  onPayRentPress,
  isAmountMasked = false,
  onRevealPress,
}: RentCardProps) {
  const dueYear = Number(rent.dueOn.slice(0, 4));
  const yearProgress = rentPeriodProgress(rent);
  const isOverdue = rent.daysLeft < 0;
  return (
    <HeroCard accessibilityLabel={copy.home.rent.cardLabel}>
      <View style={styles.titleRow}>
        <AppText variant="bodySmall" tone="secondary">
          {copy.home.rent.title(dueYear)}
        </AppText>
        <TextLink
          label={copy.home.rent.tenancyLink}
          variant="bodySmall"
          onPress={onTenancyPress}
        />
      </View>
      <View style={styles.amountRow}>
        <View style={styles.amount}>
          {rent.amountKobo === undefined ? (
            <AppText variant="heading">{copy.home.rent.hiddenAmount}</AppText>
          ) : isAmountMasked ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.home.rent.hiddenAmountLabel}
              hitSlop={8}
              onPress={onRevealPress}
            >
              <AppText variant="heading">{copy.home.rent.hiddenAmount}</AppText>
            </Pressable>
          ) : (
            <MoneyText amountKobo={rent.amountKobo} dimension="hero" />
          )}
          <AppText variant="bodySmall" tone="secondary">
            {copy.home.rent.due(
              formatDayAndMonth(rent.dueOn),
              rent.landlordName,
            )}
          </AppText>
        </View>
        <DaysBadge
          dayCount={Math.abs(rent.daysLeft)}
          label={
            isOverdue ? copy.home.rent.daysOverdue : copy.home.rent.daysLeft
          }
        />
      </View>
      <YearProgress
        quarterFills={yearProgress.quarterFills}
        accessibilityLabel={copy.home.rent.progressLabel(
          yearProgress.daysUsed,
          yearProgress.daysInPeriod,
        )}
      />
      <View style={styles.footerRow}>
        <AppText variant="meta" tone="secondary">
          {copy.home.rent.paidUntil(formatDate(rent.paidUntil))}
        </AppText>
        <AppText variant="meta" tone="secondary">
          {rent.remindersOn
            ? copy.home.rent.remindersOn
            : copy.home.rent.remindersOff}
        </AppText>
      </View>
      <PayRentButton onPress={onPayRentPress} />
    </HeroCard>
  );
}

function DaysBadge({ dayCount, label }: { dayCount: number; label: string }) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${dayCount} ${label}`}
      style={[
        styles.badge,
        { borderRadius: theme.radii.button, backgroundColor: coreColors.lime },
      ]}
    >
      <AppText
        style={{
          fontFamily: theme.fonts.numeric.bold,
          fontSize: theme.fontSizes.statistic,
          color: textColors.onLime,
          fontVariant: ["tabular-nums"],
        }}
      >
        {dayCount}
      </AppText>
      <AppText variant="meta" weight="semiBold" style={{ color: textColors.onLime }}>
        {label}
      </AppText>
    </View>
  );
}

/** Four quarter segments; the current quarter is part-filled. */
function YearProgress({
  quarterFills,
  accessibilityLabel,
}: {
  quarterFills: readonly number[];
  accessibilityLabel: string;
}) {
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={styles.quarters}
    >
      {quarterFills.map((quarterFill, quarterPosition) => (
        <View key={quarterPosition} style={styles.quarter}>
          <SegmentedProgressBar
            accessibilityLabel=""
            segments={[
              { weight: quarterFill, tone: "paid" },
              { weight: 1 - quarterFill, tone: "outstanding" },
            ]}
          />
        </View>
      ))}
    </View>
  );
}

function PayRentButton({ onPress }: { onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.payRent,
        {
          minHeight: theme.sizes.secondaryButton,
          borderRadius: theme.radii.button,
          backgroundColor: pressed ? onDarkColors.textStrong : coreColors.white,
          transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
        },
      ]}
    >
      <AppText variant="body" weight="bold" style={{ color: coreColors.nightGreen }}>
        {copy.home.rent.payRent}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  amountRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 8,
  },
  amount: { flex: 1, gap: 2 },
  badge: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    paddingVertical: 8,
    minWidth: 76,
  },
  quarters: { flexDirection: "row", gap: 6, marginTop: 16 },
  quarter: { flex: 1 },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 10,
  },
  payRent: { alignItems: "center", justifyContent: "center", marginTop: 16 },
});
