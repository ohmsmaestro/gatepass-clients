import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

interface OpenDisputeBannerProps {
  /** Days left to answer; `null` when the platform has not said. */
  daysLeft: number | null;
  /** The case was answered and is with Gatepass support: nothing to answer. */
  isWithSupport?: boolean;
  /** Leave out for a role that may not answer disputes: the line only informs. */
  onPress?: () => void;
}

/**
 * The line on 118 while a payment dispute is open: "Payment dispute open ·
 * 4 days left" (not designed, TICKETS LND-162). Opens 131 for a role that
 * may answer it.
 */
export function OpenDisputeBanner({
  daysLeft,
  isWithSupport = false,
  onPress,
}: OpenDisputeBannerProps) {
  const theme = useTheme();
  const title =
    daysLeft === null
      ? copy.s118.disputeOpenNoDays
      : copy.s118.disputeOpen(daysLeft);
  const detail = isWithSupport
    ? copy.s118.disputeOpenDetailWithSupport
    : onPress
      ? copy.s118.disputeOpenDetail
      : copy.s118.disputeOpenDetailReadOnly;
  const toneColors = theme.colors.status.deny;
  const content = (
    <>
      <Icon
        name="warning"
        size={theme.sizes.icon - 4}
        color={toneColors.text}
      />
      <View style={styles.text}>
        <AppText variant="bodySmall" weight="bold">
          {title}
        </AppText>
        <AppText variant="meta" tone="label">
          {detail}
        </AppText>
      </View>
    </>
  );
  const bannerStyle = {
    borderRadius: theme.radii.field,
    backgroundColor: toneColors.background,
    borderColor: toneColors.border,
  };
  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={`${title}. ${detail}`}
        style={[styles.banner, bannerStyle]}
      >
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.banner,
        bannerStyle,
        { opacity: pressed ? 0.8 : 1 },
      ]}
    >
      {content}
      <Icon
        name="chevronRight"
        size={theme.sizes.iconSmall}
        color={theme.colors.textPlaceholder}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderWidth: 1,
  },
  text: { flex: 1, gap: 2 },
});
