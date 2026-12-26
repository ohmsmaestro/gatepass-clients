import { statusColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Card } from "./Card";

export interface StatStripCell {
  key: string;
  /** Grey line above the number: "Visitors today". */
  label: string;
  /** The number as shown: "3", "41 kWh", "₦85.5k". */
  value: string;
  /** Grey line under the number: "1 inside now". */
  detail?: string;
  /** Green dot before the number: someone is inside right now. */
  hasLiveDot?: boolean;
  /** Leave out for a cell that only informs. */
  onPress?: () => void;
}

interface StatStripProps {
  /** Names the strip for screen readers, e.g. "Today at the gate". */
  accessibilityLabel: string;
  cells: readonly StatStripCell[];
}

const LIVE_DOT_EDGE = 8;

/**
 * White card of two or three statistic cells split by hairlines: a 12 pt
 * label, the number in Space Grotesk and a 12 pt detail line.
 */
export function StatStrip({ accessibilityLabel, cells }: StatStripProps) {
  const theme = useTheme();
  return (
    <Card isPadded={false} style={styles.card}>
      <View accessibilityLabel={accessibilityLabel} style={styles.cells}>
        {cells.map((cell, cellPosition) => {
          const cellStyle = [
            styles.cell,
            cellPosition > 0
              ? { borderLeftWidth: 1, borderLeftColor: theme.colors.hairline }
              : null,
          ];
          const cellContent = (
            <>
              <AppText variant="meta" tone="secondary" numberOfLines={1}>
                {cell.label}
              </AppText>
              <View style={styles.valueRow}>
                {cell.hasLiveDot ? (
                  <View
                    style={[
                      styles.liveDot,
                      { backgroundColor: statusColors.allow.solid },
                    ]}
                  />
                ) : null}
                <AppText
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    fontFamily: theme.fonts.numeric.bold,
                    fontSize: theme.fontSizes.statistic,
                    fontVariant: ["tabular-nums"],
                    color: theme.colors.textPrimary,
                  }}
                >
                  {cell.value}
                </AppText>
              </View>
              {cell.detail ? (
                <AppText variant="meta" tone="secondary" numberOfLines={1}>
                  {cell.detail}
                </AppText>
              ) : null}
            </>
          );
          const cellLabel = [cell.label, cell.value, cell.detail]
            .filter(Boolean)
            .join(", ");
          return cell.onPress ? (
            <Pressable
              key={cell.key}
              isFocusRingInset
              accessibilityRole="button"
              accessibilityLabel={cellLabel}
              onPress={cell.onPress}
              style={({ pressed }) => [
                cellStyle,
                { opacity: pressed ? 0.7 : 1 },
              ]}
            >
              {cellContent}
            </Pressable>
          ) : (
            <View
              key={cell.key}
              accessible
              accessibilityLabel={cellLabel}
              style={cellStyle}
            >
              {cellContent}
            </View>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { overflow: "hidden" },
  cells: { flexDirection: "row" },
  cell: { flex: 1, paddingHorizontal: 12, paddingVertical: 14, gap: 2 },
  valueRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  liveDot: {
    width: LIVE_DOT_EDGE,
    height: LIVE_DOT_EDGE,
    borderRadius: LIVE_DOT_EDGE / 2,
  },
});
