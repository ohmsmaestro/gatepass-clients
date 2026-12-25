import type { StatusTone } from "@gatepass/tokens";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

interface StatusPillProps {
  /** `allow` green, `check` amber, `deny` red, `neutral` grey. */
  tone: StatusTone;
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
  const toneColors = theme.colors.status[tone];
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
          color: variant === "solid" ? theme.colors.surface : toneColors.text,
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
