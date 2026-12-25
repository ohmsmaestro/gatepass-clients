import { AppText, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";

interface UnitNamePreviewProps {
  /** "Unit names preview". */
  accessibilityLabel: string;
  unitNames: readonly string[];
}

/** The chips under "Name them" on 113: one per unit, showing the name it will get. */
export function UnitNamePreview({
  accessibilityLabel,
  unitNames,
}: UnitNamePreviewProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={`${accessibilityLabel}: ${unitNames.join(", ")}`}
      accessibilityLiveRegion="polite"
      style={styles.chips}
    >
      {unitNames.map((unitName) => (
        <View
          key={unitName}
          style={[
            styles.chip,
            {
              borderRadius: theme.radii.pill,
              borderColor: theme.colors.border,
              backgroundColor: theme.colors.surface,
            },
          ]}
        >
          <AppText variant="label" weight="semiBold" tone="label">
            {unitName}
          </AppText>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1 },
});
