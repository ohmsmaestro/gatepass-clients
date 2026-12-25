import { AppText, ProgressSegments } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";

interface RegistrationProgressProps {
  /** Filled segments. */
  step: number;
  totalSteps: number;
  /** "Step 1 of 4 · Details"; leave out for the bare bar of 109. */
  label?: string;
  /** Read by screen readers when there is no visible label. */
  accessibilityLabel?: string;
}

/** The segment bar under the intro of 104–107 and 109, with its step label. */
export function RegistrationProgress({
  step,
  totalSteps,
  label,
  accessibilityLabel,
}: RegistrationProgressProps) {
  return (
    <View style={styles.progress}>
      <ProgressSegments
        filledCount={step}
        totalCount={totalSteps}
        accessibilityLabel={label ?? accessibilityLabel ?? ""}
      />
      {label ? (
        <AppText variant="label" weight="semiBold" tone="secondary">
          {label}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  progress: { gap: 8 },
});
