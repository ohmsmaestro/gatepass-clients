import { AppText, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import { Pressable, StyleSheet, View } from "react-native";

export type SyncChipTone = "green" | "amber" | "red" | "grey";

const TONE_COLOR: Record<SyncChipTone, string> = {
  green: guardDarkColors.brand.green,
  amber: guardDarkColors.warning.foreground,
  red: guardDarkColors.danger.foreground,
  grey: guardDarkColors.text.secondary,
};

interface SyncChipProps {
  label: string;
  tone: SyncChipTone;
  /** Opens the sync screen (94). */
  onPress?: () => void;
}

/** A dot and a word: "Offline", "Synced 2:20 pm", "Check clock". */
export function SyncChip({ label, tone, onPress }: SyncChipProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={onPress}
      hitSlop={(guardDarkSizes.minimumHit - 32) / 2}
      style={[
        styles.chip,
        {
          borderRadius: theme.radii.pill,
          backgroundColor: guardDarkColors.background.card,
          borderColor: guardDarkColors.border.subtle,
        },
      ]}
    >
      <View
        style={[
          styles.dot,
          { borderRadius: theme.radii.pill, backgroundColor: TONE_COLOR[tone] },
        ]}
      />
      <AppText variant="meta" weight="semiBold" style={{ color: TONE_COLOR[tone] }}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 32,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  dot: { width: 8, height: 8 },
});
