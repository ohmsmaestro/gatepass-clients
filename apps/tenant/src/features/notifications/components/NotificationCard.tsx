import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { accentColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import {
  type Notification,
  notificationCallToAction,
  notificationIcon,
  notificationTimeLabel,
} from "../model/notificationView";

interface NotificationCardProps {
  notification: Notification;
  now: Date;
  /** An estate announcement that was tapped: the whole body shows. */
  isExpanded: boolean;
  onPress: () => void;
}

const ICON_TILE_EDGE = 40;
const UNREAD_DOT_EDGE = 8;
const COLLAPSED_BODY_LINES = 3;

/**
 * One card of the notification centre (29): icon tile, title with its
 * time, body and an optional pill ("Pay rent", "Review"). Unread is a
 * white card, read an off-white one.
 */
export function NotificationCard({
  notification,
  now,
  isExpanded,
  onPress,
}: NotificationCardProps) {
  const theme = useTheme();
  const isUnread = notification.readAt === null;
  const icon = notificationIcon(notification);
  const iconColors = theme.colors.status[icon.tone];
  const timeLabel = notificationTimeLabel(notification, now);
  const callToAction = notificationCallToAction(notification);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={copy.notifications.inbox.cardLabel(
        notification.title,
        notification.body,
        timeLabel,
        isUnread,
      )}
      accessibilityState={{ expanded: isExpanded }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          borderRadius: theme.radii.card,
          borderColor: theme.colors.border,
          backgroundColor: isUnread
            ? theme.colors.surface
            : theme.colors.surfaceAlternate,
          padding: theme.spacing.cardPadding,
          transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
        },
      ]}
    >
      <View
        style={[
          styles.iconTile,
          {
            borderRadius: theme.radii.tile,
            backgroundColor: iconColors.background,
          },
        ]}
      >
        <Icon name={icon.name} size={20} color={iconColors.text} />
      </View>
      <View style={styles.words}>
        <View style={styles.titleLine}>
          <AppText
            variant="body"
            weight={isUnread ? "bold" : "semiBold"}
            style={styles.title}
          >
            {notification.title}
          </AppText>
          {isUnread ? (
            <View
              style={[
                styles.unreadDot,
                { backgroundColor: accentColors.unreadDot },
              ]}
            />
          ) : null}
          <AppText variant="meta" tone="secondary">
            {timeLabel}
          </AppText>
        </View>
        <AppText
          variant="bodySmall"
          tone="secondary"
          numberOfLines={isExpanded ? undefined : COLLAPSED_BODY_LINES}
        >
          {notification.body}
        </AppText>
        {callToAction ? (
          <View
            style={[
              styles.pill,
              {
                borderRadius: theme.radii.pill,
                backgroundColor: theme.colors.actionBackground,
              },
            ]}
          >
            <AppText
              variant="label"
              weight="semiBold"
              style={{ color: theme.colors.actionText }}
            >
              {callToAction}
            </AppText>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", gap: 12, borderWidth: 1 },
  iconTile: {
    width: ICON_TILE_EDGE,
    height: ICON_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
  words: { flex: 1, gap: 4 },
  titleLine: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1 },
  unreadDot: {
    width: UNREAD_DOT_EDGE,
    height: UNREAD_DOT_EDGE,
    borderRadius: UNREAD_DOT_EDGE / 2,
  },
  pill: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
});
