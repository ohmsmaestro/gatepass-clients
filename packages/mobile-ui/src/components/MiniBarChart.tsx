import { coreColors, onDarkColors } from "@gatepass/tokens";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

interface MiniBarChartProps {
  /** One value per bar, oldest first (twelve months of payments in kobo). */
  values: readonly number[];
  /** Labels under the bars, spread evenly: "Jan", "Apr", "Jul", "Oct", "Dec". */
  axisLabels?: readonly string[];
  /** Read by screen readers in place of the bars: "Most paid in January". */
  accessibilityLabel: string;
  /** Height of the tallest bar in points. */
  height?: number;
}

/** A bar is never shorter than this, so an empty month still shows its slot. */
const MINIMUM_BAR_HEIGHT = 4;
const BAR_RADIUS = 3;

/**
 * The small bar chart of a dark summary card (tenant 40 · Payment
 * history): the tallest bar in lime, the others in translucent white.
 * Drawn for dark surfaces only.
 */
export function MiniBarChart({
  values,
  axisLabels,
  accessibilityLabel,
  height = 56,
}: MiniBarChartProps) {
  const theme = useTheme();
  const largestValue = Math.max(0, ...values);
  const tallestPosition = largestValue > 0 ? values.indexOf(largestValue) : -1;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      <View style={[styles.bars, { height }]}>
        {values.map((value, barPosition) => (
          <View
            // A bar has no identity beyond its place on the axis.
            key={barPosition}
            style={[
              styles.bar,
              {
                height:
                  largestValue > 0
                    ? Math.max(
                        MINIMUM_BAR_HEIGHT,
                        Math.round((value / largestValue) * height),
                      )
                    : MINIMUM_BAR_HEIGHT,
                backgroundColor:
                  barPosition === tallestPosition
                    ? coreColors.lime
                    : onDarkColors.ringLight,
              },
            ]}
          />
        ))}
      </View>
      {axisLabels && axisLabels.length > 0 ? (
        <View style={styles.axis}>
          {axisLabels.map((axisLabel) => (
            <Text
              key={axisLabel}
              style={{
                color: onDarkColors.textMuted,
                fontFamily: theme.fonts.interface.medium,
                fontSize: theme.fontSizes.meta,
              }}
            >
              {axisLabel}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  bar: { flex: 1, borderRadius: BAR_RADIUS },
  axis: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
});
