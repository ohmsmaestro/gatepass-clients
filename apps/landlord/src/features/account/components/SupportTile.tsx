import { AppText, Icon, type IconName, useTheme } from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";

interface SupportTileProps {
  icon: IconName;
  title: string;
  /** 12 pt line under the title: "Chat · replies in ~3 min". */
  subtitle: string;
  /** `primary` = the green chat tile; `surface` = the white call tile. */
  tone: "primary" | "surface";
  onPress: () => void;
}

/** One of the two contact tiles at the top of 146 · Help & support. */
export function SupportTile({
  icon,
  title,
  subtitle,
  tone,
  onPress,
}: SupportTileProps) {
  const theme = useTheme();
  const isPrimary = tone === "primary";
  const textColor = isPrimary
    ? theme.colors.actionText
    : theme.colors.textPrimary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${subtitle}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          borderRadius: theme.radii.card,
          padding: theme.spacing.cardPadding,
          backgroundColor: isPrimary
            ? theme.colors.actionBackground
            : theme.colors.surface,
          borderColor: isPrimary
            ? theme.colors.actionBackground
            : theme.colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Icon name={icon} color={textColor} />
      <View style={styles.text}>
        <AppText variant="body" weight="bold" style={{ color: textColor }}>
          {title}
        </AppText>
        <AppText
          variant="meta"
          style={{
            color: isPrimary
              ? theme.colors.actionText
              : theme.colors.textSecondary,
          }}
        >
          {subtitle}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, gap: 14, borderWidth: 1 },
  text: { gap: 2 },
});
