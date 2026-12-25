import type { StatusTone } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon, type IconName } from "./Icon";

interface BannerProps {
  /** `allow` green information, `check` amber notice, `deny` red warning. */
  tone: StatusTone;
  /** Plain message; use `children` when part of it is bold or a link. */
  message?: string;
  children?: ReactNode;
  icon?: IconName;
  /** `alert` interrupts the screen reader; `status` waits its turn. */
  announce?: "alert" | "status";
  /** `card` is the bordered notice card; `row` is the bare alert row under a field. */
  variant?: "card" | "row";
}

/** Notice card or alert row. The icon and words carry the meaning, not the colour alone. */
export function Banner({
  tone,
  message,
  children,
  icon,
  announce = "status",
  variant = "card",
}: BannerProps) {
  const theme = useTheme();
  const toneColors = theme.colors.status[tone];
  const iconName: IconName =
    icon ??
    (tone === "allow" ? "check" : tone === "neutral" ? "clock" : "warning");

  return (
    <View
      accessible
      accessibilityRole={announce === "alert" ? "alert" : undefined}
      accessibilityLiveRegion={announce === "alert" ? "assertive" : "polite"}
      style={[
        styles.banner,
        variant === "card"
          ? {
              padding: theme.spacing.cardPadding,
              borderRadius: theme.radii.card,
              borderWidth: 1,
              borderColor: toneColors.border,
              backgroundColor: toneColors.background,
            }
          : null,
      ]}
    >
      <View style={styles.icon}>
        <Icon
          name={iconName}
          size={theme.sizes.iconSmall}
          color={toneColors.text}
        />
      </View>
      <AppText
        variant="bodySmall"
        weight="medium"
        style={[styles.message, { color: toneColors.text }]}
      >
        {children ?? message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  icon: { paddingTop: 1 },
  message: { flex: 1 },
});
