import { AppText, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";

export interface StatTile {
  label: string;
  value: number;
  tone?: "plain" | "green" | "red";
}

interface StatTilesProps {
  tiles: readonly StatTile[];
}

/** The dark count tiles of 74, 88 and 95: Entries | Inside | Denied. */
export function StatTiles({ tiles }: StatTilesProps) {
  const theme = useTheme();
  return (
    <View style={styles.tiles}>
      {tiles.map((tile) => (
        <View
          key={tile.label}
          accessible
          accessibilityLabel={`${tile.label}: ${tile.value}`}
          style={[
            styles.tile,
            {
              borderRadius: theme.radii.tile,
              backgroundColor: guardDarkColors.background.card,
              borderColor: guardDarkColors.border.subtle,
            },
          ]}
        >
          <AppText
            style={{
              fontFamily: theme.fonts.numeric.bold,
              fontVariant: ["tabular-nums"],
              fontSize: theme.fontSizes.heading,
              color:
                tile.tone === "green"
                  ? guardDarkColors.brand.green
                  : tile.tone === "red"
                    ? guardDarkColors.danger.foreground
                    : guardDarkColors.text.primary,
            }}
          >
            {String(tile.value)}
          </AppText>
          <AppText variant="meta" tone="secondary">
            {tile.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: "row", gap: 10 },
  tile: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 2,
  },
});
