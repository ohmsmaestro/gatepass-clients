import { coreColors, onDarkColors } from "@gatepass/tokens";
import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";

const HERO_HEIGHT = 260;
const ARCH_WIDTH = 150;
const ARCH_HEIGHT = 170;
const TILE_EDGE = 64;
const TILE_GRID = [
  [true, false, true],
  [false, true, true],
  [true, true, false],
] as const;

/**
 * The welcome illustration: a gate arch on night green, a code tile and the
 * lime chip "CODE 482 913". Decorative; hidden from screen readers.
 */
export function WelcomeHero() {
  const theme = useTheme();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.hero,
        {
          borderRadius: theme.radii.hero,
          backgroundColor: coreColors.nightGreen,
        },
      ]}
    >
      <View style={[styles.arch, { borderColor: onDarkColors.ringLight }]}>
        <Icon name="gate" size={56} color={coreColors.lime} />
      </View>
      <View
        style={[
          styles.tile,
          {
            borderRadius: theme.radii.button,
            backgroundColor: theme.colors.surface,
          },
        ]}
      >
        {TILE_GRID.map((tileRow, rowPosition) => (
          <View key={rowPosition} style={styles.tileRow}>
            {tileRow.map((isFilled, cellPosition) => (
              <View
                key={cellPosition}
                style={[
                  styles.tileCell,
                  isFilled ? { backgroundColor: coreColors.ink } : null,
                ]}
              />
            ))}
          </View>
        ))}
      </View>
      <View
        style={[
          styles.chip,
          {
            borderRadius: theme.radii.pill,
            backgroundColor: coreColors.lime,
          },
        ]}
      >
        <AppText
          variant="label"
          weight="bold"
          style={{
            color: coreColors.nightGreen,
            fontFamily: theme.fonts.numeric.bold,
          }}
        >
          {copy.welcome.heroChip}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    height: HERO_HEIGHT,
    alignItems: "center",
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  arch: {
    width: ARCH_WIDTH,
    height: ARCH_HEIGHT,
    borderWidth: 2,
    borderBottomWidth: 0,
    borderTopLeftRadius: ARCH_WIDTH / 2,
    borderTopRightRadius: ARCH_WIDTH / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  tile: {
    position: "absolute",
    right: 28,
    top: 36,
    width: TILE_EDGE,
    height: TILE_EDGE,
    padding: 10,
    gap: 4,
  },
  tileRow: { flex: 1, flexDirection: "row", gap: 4 },
  tileCell: { flex: 1, borderRadius: 3 },
  chip: {
    position: "absolute",
    left: 24,
    bottom: 28,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
});
