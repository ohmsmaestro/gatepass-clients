import { formatMeterNumber } from "@gatepass/core";
import { AppText, HeroCard, Icon, StatusPill, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { Meter } from "../api/powerApi";
import { discoName } from "../model/power";

interface MeterHeroCardProps {
  meter: Meter;
  /** "House 12": the unit of the active home. */
  unitLabel: string | undefined;
  /** "98.4 kWh" of the newest delivered purchase; the line is hidden without one. */
  lastUnits: string | null;
  /** Opens the saved meters. */
  onPress: () => void;
}

/** The dark "Saved meter" card of 46: DisCo, "Validated", number, name and last units. */
export function MeterHeroCard({
  meter,
  unitLabel,
  lastUnits,
  onPress,
}: MeterHeroCardProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={copy.power.buy.switchMeterHint}
      onPress={onPress}
    >
      <HeroCard accessibilityLabel={copy.power.buy.meterCardLabel}>
        <MeterHeroContent meter={meter} unitLabel={unitLabel} lastUnits={lastUnits} />
      </HeroCard>
    </Pressable>
  );
}

/** Drawn inside the card, so it reads the dark scheme of the card. */
function MeterHeroContent({
  meter,
  unitLabel,
  lastUnits,
}: Omit<MeterHeroCardProps, "onPress">) {
  const theme = useTheme();
  return (
    <View style={styles.content}>
      <View style={styles.topRow}>
        <AppText variant="eyebrow" tone="secondary" style={styles.eyebrow}>
          {copy.power.buy.meterEyebrow(
            copy.power.meterTypes[meter.type],
            discoName(meter.disco),
          )}
        </AppText>
        <StatusPill tone="lime" label={copy.power.buy.validated} />
      </View>
      <View style={styles.numberRow}>
        <AppText
          style={{
            fontFamily: theme.fonts.numeric.bold,
            fontSize: theme.fontSizes.heading,
            color: theme.colors.textPrimary,
          }}
        >
          {formatMeterNumber(meter.meterNumber)}
        </AppText>
        <Icon name="chevronDown" size={20} color={theme.colors.textSecondary} />
      </View>
      <AppText variant="bodySmall" tone="secondary">
        {unitLabel
          ? copy.power.buy.meterOwnerLine(meter.customerName, unitLabel)
          : meter.customerName}
      </AppText>
      {lastUnits !== null ? (
        <AppText variant="bodySmall" weight="semiBold" tone="accent">
          {copy.power.buy.lastUnits(lastUnits)}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 8 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  eyebrow: { flexShrink: 1 },
  numberRow: { flexDirection: "row", alignItems: "center", gap: 8 },
});
