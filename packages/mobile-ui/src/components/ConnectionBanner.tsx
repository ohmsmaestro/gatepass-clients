import { powerColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Icon } from "./Icon";

interface ConnectionBannerProps {
  /** "No internet. Passes still work, payments will wait." */
  message: string;
}

/**
 * The slim dark strip drawn edge to edge while the phone is offline
 * (tenant 30): gold words on dark brown, announced once as an alert.
 */
export function ConnectionBanner({ message }: ConnectionBannerProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityRole="alert"
      style={[
        styles.banner,
        {
          backgroundColor: powerColors.offlineBannerBackground,
          paddingHorizontal: theme.spacing.screenMargin,
        },
      ]}
    >
      <Icon name="warning" size={18} color={powerColors.offlineBannerText} />
      <AppText
        variant="bodySmall"
        weight="semiBold"
        style={[styles.text, { color: powerColors.offlineBannerText }]}
      >
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
  },
  text: { flex: 1 },
});
