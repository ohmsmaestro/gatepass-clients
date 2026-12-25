import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

interface ProgressSegmentsProps {
  /** Number of filled segments. */
  filledCount: number;
  totalCount?: number;
  /** Read by screen readers, e.g. "Step 2 of 3". */
  accessibilityLabel: string;
}

/** Onboarding progress: three bars, filled up to the current step. */
export function ProgressSegments({
  filledCount,
  totalCount = 3,
  accessibilityLabel,
}: ProgressSegmentsProps) {
  const theme = useTheme();
  const segmentPositions = Array.from(
    { length: totalCount },
    (_, segmentPosition) => segmentPosition,
  );
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: totalCount, now: filledCount }}
      style={styles.segments}
    >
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
                  ? theme.colors.accent
                  : theme.colors.border,
            },
          ]}
        />
      ))}
    </View>
  );
}

interface StepProgressBarProps {
  currentStep: number;
  totalSteps: number;
  /** Visible label, e.g. "Step 1 of 3". */
  label: string;
}

/** Thin bar of the reset-password flow, filled to `currentStep / totalSteps`. */
export function StepProgressBar({
  currentStep,
  totalSteps,
  label,
}: StepProgressBarProps) {
  const theme = useTheme();
  const filledPercent = Math.round((currentStep / totalSteps) * 100);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: totalSteps, now: currentStep }}
      style={[
        styles.track,
        {
          height: theme.sizes.progressBar,
          borderRadius: theme.radii.pill,
          backgroundColor: theme.colors.border,
        },
      ]}
    >
      <View
        style={{
          width: `${filledPercent}%`,
          height: theme.sizes.progressBar,
          borderRadius: theme.radii.pill,
          backgroundColor: theme.colors.accent,
        }}
      />
    </View>
  );
}

/** The "Step N of 3" text shown at the right of the reset-password top row. */
export function StepLabel({ label }: { label: string }) {
  return (
    <AppText variant="label" tone="secondary">
      {label}
    </AppText>
  );
}

const styles = StyleSheet.create({
  segments: { flexDirection: "row", gap: 6 },
  segment: { flex: 1 },
  track: { overflow: "hidden" },
});
