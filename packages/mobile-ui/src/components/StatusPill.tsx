import { type StatusTone, coreColors } from "@gatepass/tokens";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

interface StatusPillProps {
  /**
   * `allow` green, `check` amber, `deny` red, `neutral` grey; `lime` is the
   * "Checked in" chip drawn on dark pass cards.
   */
  tone: StatusTone | "lime";
  /** Always shown: colour is never the only signal. */
  label: string;
  /** `solid` is the filled verdict colour with white text. */
  variant?: "tinted" | "solid";
}

export function StatusPill({
  tone,
  label,
  variant = "tinted",
}: StatusPillProps) {
  const theme = useTheme();
  const toneColors =
    tone === "lime"
      ? {
          solid: coreColors.lime,
          background: coreColors.lime,
          text: coreColors.nightGreen,
        }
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
