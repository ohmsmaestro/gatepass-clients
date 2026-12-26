import { type StatusTone, accentColors, coreColors } from "@gatepass/tokens";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

interface StatusPillProps {
  /**
   * `allow` green, `check` amber, `deny` red, `neutral` grey; `lime` is the
   * "Checked in" chip drawn on dark pass cards; `purple` marks staff and
   * caretaker roles and `navy` is the blue-grey chip of walk-ins.
   */
  tone: StatusPillTone;
  /** Always shown: colour is never the only signal. */
  label: string;
  /** `solid` is the filled verdict colour with white text. */
  variant?: "tinted" | "solid";
}

export type StatusPillTone = StatusTone | "lime" | "purple" | "navy";

const ACCENT_TONE_COLORS = {
  lime: {
    solid: coreColors.lime,
    background: coreColors.lime,
    text: coreColors.nightGreen,
  },
  purple: {
    solid: accentColors.purple.text,
    background: accentColors.purple.background,
    text: accentColors.purple.text,
  },
  navy: {
    solid: accentColors.navy.text,
    background: accentColors.navy.background,
    text: accentColors.navy.text,
  },
} as const;

export function StatusPill({
  tone,
  label,
  variant = "tinted",
}: StatusPillProps) {
  const theme = useTheme();
  const toneColors =
    tone === "lime" || tone === "purple" || tone === "navy"
      ? ACCENT_TONE_COLORS[tone]
      : theme.colors.status[tone];
  const solidTextColor =
    tone === "lime" ? coreColors.nightGreen : theme.colors.surface;
  return (
    <View
      style={[
        styles.pill,
        {
          borderRadius: theme.radii.pill,
          backgroundColor:
            variant === "solid" ? toneColors.solid : toneColors.background,
        },
      ]}
    >
      <Text
        maxFontSizeMultiplier={theme.maximumFontSizeMultiplier}
        style={{
          color: variant === "solid" ? solidTextColor : toneColors.text,
          fontFamily: theme.fonts.interface.semiBold,
          fontSize: theme.fontSizes.meta,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4 },
});
