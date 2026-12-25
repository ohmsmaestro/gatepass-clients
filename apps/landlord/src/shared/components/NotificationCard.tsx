import { accentColors } from "@gatepass/tokens";
import {
  AppText,
  Card,
  Icon,
  type IconName,
  useTheme,
} from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";

interface NotificationCardProps {
  icon: IconName;
  /** Colour of the icon tile: a status tone, or the purple of people events. */
  tone: "allow" | "check" | "deny" | "neutral" | "purple";
  title: string;
  /** Right-aligned: "8:41 am", "Mon", "14 Dec". */
  timeLabel: string;
  /** Grey line under the title. */
  contextLine?: string;
  /** Draws the small green dot of an unread notification. */
  isUnread?: boolean;
  /** Said for the dot by screen readers, e.g. "Unread". */
  unreadAccessibilityLabel?: string;
  /** Leave out for a notification that leads nowhere. */
  onPress?: () => void;
}

const TILE_EDGE_LENGTH = 40;
const UNREAD_DOT_DIAMETER = 8;

/**
 * One notification of an inbox (136): icon tile by type, bold title, time
 * at the right, grey context line and the unread dot.
 */
export function NotificationCard({
  icon,
  tone,
  title,
  timeLabel,
  contextLine,
  isUnread = false,
  unreadAccessibilityLabel,
  onPress,
}: NotificationCardProps) {
  const theme = useTheme();
  const tileColors =
    tone === "purple" ? accentColors.purple : theme.colors.status[tone];
  const accessibilityLabel = [
    title,
    isUnread ? unreadAccessibilityLabel : undefined,
    contextLine,
    timeLabel,
  ]
    .filter(Boolean)
    .join(", ");
  const cardContent = (
    <Card style={styles.card}>
      <View
        style={[
          styles.tile,
          {
            borderRadius: theme.radii.tile,
            backgroundColor: tileColors.background,
          },
        ]}
      >
        <Icon name={icon} size={theme.sizes.icon - 4} color={tileColors.text} />
      </View>
      <View style={styles.text}>
        <View style={styles.titleLine}>
          <AppText weight="bold" numberOfLines={2} style={styles.title}>
            {title}
          </AppText>
          {isUnread ? (
            <View
              style={[
                styles.unreadDot,
                {
                  borderRadius: theme.radii.pill,
                  backgroundColor: theme.colors.accent,
                },
              ]}
            />
          ) : null}
          <AppText variant="meta" tone="secondary">
            {timeLabel}
          </AppText>
        </View>
        {contextLine ? (
          <AppText variant="bodySmall" tone="secondary" numberOfLines={3}>
            {contextLine}
          </AppText>
        ) : null}
      </View>
    </Card>
  );
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={accessibilityLabel}>
        {cardContent}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      {cardContent}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  tile: {
    width: TILE_EDGE_LENGTH,
    height: TILE_EDGE_LENGTH,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, gap: 2 },
  titleLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1 },
  unreadDot: { width: UNREAD_DOT_DIAMETER, height: UNREAD_DOT_DIAMETER },
});
