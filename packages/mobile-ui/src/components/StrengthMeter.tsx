import { lineColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

interface StrengthMeterProps {
  /** Filled segments, 0 to `totalCount`. */
  filledCount: number;
  totalCount?: number;
  /** The level in words, e.g. "Strong"; leave out while nothing is typed. */
  label?: string;
  /** Names the meter for screen readers, e.g. "Password strength". */
  accessibilityLabel: string;
}

/** Password strength: four short bars and the level in words. */
export function StrengthMeter({
  filledCount,
  totalCount = 4,
  label,
  accessibilityLabel,
}: StrengthMeterProps) {
  const theme = useTheme();
  const segmentPositions = Array.from(
    { length: totalCount },
    (_, segmentPosition) => segmentPosition,
  );
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={
        label ? `${accessibilityLabel}: ${label}` : accessibilityLabel
      }
      accessibilityValue={{ min: 0, max: totalCount, now: filledCount }}
      style={styles.meter}
    >
      <View style={styles.segments}>
        {segmentPositions.map((segmentPosition) => (
          <View
            key={segmentPosition}
            style={[
              styles.segment,
              {
                height: theme.sizes.progressBar,
                borderRadius: theme.radii.pill,
                backgroundColor:
                  segmentPosition < filledCount
                    ? theme.colors.status.allow.solid
                    : lineColors.track,
              },
            ]}
          />
        ))}
      </View>
      {label ? (
        <AppText variant="meta" weight="semiBold" tone="allow">
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  meter: { flexDirection: "row", alignItems: "center", gap: 12 },
  segments: { flex: 1, flexDirection: "row", gap: 6 },
  segment: { flex: 1 },
});
