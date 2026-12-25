import type { Schema } from "@gatepass/api-client";
import { formatNairaCompact, percentOf } from "@gatepass/core";
import {
  AppText,
  Card,
  Icon,
  ProgressLine,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { statusColors } from "@gatepass/tokens";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

interface PropertyCardProps {
  property: Schema<"LandlordProperty">;
  /** Off for a caretaker who does not see the ledger: no rent roll, no arrears. */
  isMoneyShown: boolean;
  onPress: () => void;
}

/**
 * One property on 112: name and address, occupied units, rent roll and
 * arrears for the cycle, the occupancy bar and the vacancy chip.
 */
export function PropertyCard({
  property,
  isMoneyShown,
  onPress,
}: PropertyCardProps) {
  const theme = useTheme();
  const address = copy.s112.address(property.street, property.areaLga);
  const unitCount = property.unitCount ?? 0;
  const occupiedCount = property.occupiedCount ?? 0;
  const vacantCount = Math.max(0, unitCount - occupiedCount);
  const owingKobo =
    property.expectedKobo === undefined || property.collectedKobo === undefined
      ? null
      : Math.max(0, property.expectedKobo - property.collectedKobo);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.s112.propertyLabel(property.name, address)}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}
    >
      <Card>
        <View style={styles.card}>
          <View style={styles.titleRow}>
            <View
              style={[
                styles.tile,
                {
                  borderRadius: theme.radii.tile,
                  backgroundColor: statusColors.allow.tint,
                },
              ]}
            >
              <Icon
                name="building"
                size={theme.sizes.icon - 4}
                color={theme.colors.accent}
              />
            </View>
            <View style={styles.titleText}>
              <AppText variant="bodyLarge" weight="bold" numberOfLines={1}>
                {property.name}
              </AppText>
              <AppText variant="meta" tone="secondary" numberOfLines={1}>
                {address}
              </AppText>
            </View>
            <Icon
              name="chevronRight"
              size={theme.sizes.iconSmall}
              color={theme.colors.textPlaceholder}
            />
          </View>
          <View style={styles.stats}>
            <PropertyStat
              label={copy.s112.occupied}
              value={copy.s112.occupiedOfUnits(occupiedCount, unitCount)}
            />
            {isMoneyShown && property.expectedKobo !== undefined ? (
              <PropertyStat
                label={copy.s112.rentRoll}
                value={formatNairaCompact(property.expectedKobo)}
              />
            ) : null}
            {isMoneyShown && owingKobo !== null ? (
              <PropertyStat
                label={copy.s112.owing}
                value={
                  owingKobo > 0
                    ? formatNairaCompact(owingKobo)
                    : copy.common.none
                }
                isAlert={owingKobo > 0}
              />
            ) : null}
          </View>
          <View style={styles.occupancyRow}>
            <View style={styles.occupancyBar}>
              <ProgressLine
                dimension="regular"
                percent={percentOf(occupiedCount, unitCount)}
                tone="accent"
                accessibilityLabel={copy.s112.unitsOccupied(
                  occupiedCount,
                  unitCount,
                )}
              />
            </View>
            {unitCount === 0 ? (
              <StatusPill tone="neutral" label={copy.s112.noUnits} />
            ) : vacantCount > 0 ? (
              <StatusPill
                tone="check"
                label={copy.s112.vacantCount(vacantCount)}
              />
            ) : (
              <StatusPill tone="allow" label={copy.s112.fullyLet} />
            )}
          </View>
        </View>
      </Card>
    </Pressable>
  );
}

interface PropertyStatProps {
  label: string;
  value: string;
  /** Red value: arrears above zero. */
  isAlert?: boolean;
}

function PropertyStat({ label, value, isAlert = false }: PropertyStatProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={styles.stat}
    >
      <AppText variant="meta" tone="secondary">
        {label}
      </AppText>
      <AppText
        tone={isAlert ? "deny" : "primary"}
        style={{
          fontFamily: theme.fonts.numeric.bold,
          fontSize: theme.fontSizes.bodyLarge,
          fontVariant: ["tabular-nums"],
        }}
      >
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  titleText: { flex: 1, gap: 2 },
  tile: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  stats: { flexDirection: "row", gap: 12 },
  stat: { flex: 1, gap: 2 },
  occupancyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  occupancyBar: { flex: 1 },
});
