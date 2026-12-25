import {
  AppText,
  HeroCard,
  Icon,
  StatTriplet,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { ReminderHero } from "../model/reminderSchedule";

const BELL_TILE_EDGE = 40;

interface RemindersHeroProps {
  hero: ReminderHero;
}

/**
 * The dark card at the top of 126: the bell, "Automatic for all 15
 * tenants", "You never have to chase rent" and the three tiles ("Sent in
 * Dec", "Paid after", "Next").
 */
export function RemindersHero({ hero }: RemindersHeroProps) {
  return (
    <HeroCard accessibilityLabel={copy.s126.heroLabel}>
      <View style={styles.headingRow}>
        <BellTile />
        <View style={styles.headingText}>
          <AppText variant="section">{hero.heading}</AppText>
          <AppText variant="bodySmall" tone="secondary">
            {copy.s126.neverChase}
          </AppText>
        </View>
      </View>
      <StatTriplet
        stats={hero.tiles.map((tile) => ({
          label: tile.label,
          value: tile.value,
        }))}
      />
    </HeroCard>
  );
}

/** Drawn inside the hero, so the colours are those of the dark scheme. */
function BellTile() {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.bellTile,
        {
          borderRadius: theme.radii.tile,
          backgroundColor: theme.colors.surface,
        },
      ]}
    >
      <Icon name="bell" size={theme.sizes.icon} color={theme.colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  headingRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  headingText: { flex: 1, gap: 2 },
  bellTile: {
    width: BELL_TILE_EDGE,
    height: BELL_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
});
