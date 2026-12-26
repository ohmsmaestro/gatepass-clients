import { accentColors } from "@gatepass/tokens";
import {
  AppText,
  Avatar,
  Icon,
  IconButton,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";

interface HomeHeaderProps {
  initials: string;
  /** "Good afternoon, Adaeze" or "Offline mode". */
  title: string;
  /** "House 12 · Palm Estate"; empty while the home is not known. */
  homeLabel: string;
  onAvatarPress: () => void;
  /** Leave out to draw the home as plain text: one home, or offline. */
  onHomePress?: () => void;
  /** Leave out to hide the bell (offline). */
  onBellPress?: () => void;
  unreadCount?: number;
}

const UNREAD_DOT_EDGE = 10;

/** Header of Home (16, 30): avatar, greeting, unit chip and the bell. */
export function HomeHeader({
  initials,
  title,
  homeLabel,
  onAvatarPress,
  onHomePress,
  onBellPress,
  unreadCount = 0,
}: HomeHeaderProps) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={copy.home.header.avatarLabel}
        hitSlop={4}
        onPress={onAvatarPress}
      >
        <Avatar initials={initials} tone="dark" />
      </Pressable>
      <View style={styles.titles}>
        <AppText variant="bodySmall" tone="secondary" numberOfLines={1}>
          {title}
        </AppText>
        {homeLabel ? (
          onHomePress ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.home.header.switchHomeLabel(homeLabel)}
              hitSlop={8}
              onPress={onHomePress}
              style={styles.homeChip}
            >
              <AppText variant="bodyLarge" weight="bold" numberOfLines={1}>
                {homeLabel}
              </AppText>
              <Icon
                name="chevronDown"
                size={16}
                color={theme.colors.textPrimary}
              />
            </Pressable>
          ) : (
            <AppText variant="bodyLarge" weight="bold" numberOfLines={1}>
              {homeLabel}
            </AppText>
          )
        ) : null}
      </View>
      {onBellPress ? (
        <View>
          <IconButton
            icon="bell"
            accessibilityLabel={copy.home.header.notificationsLabel(unreadCount)}
            onPress={onBellPress}
          />
          {unreadCount > 0 ? (
            <View
              pointerEvents="none"
              style={[
                styles.unreadDot,
                {
                  backgroundColor: accentColors.unreadDot,
                  borderColor: theme.colors.surface,
                },
              ]}
            />
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  titles: { flex: 1, gap: 2 },
  homeChip: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 4,
  },
  unreadDot: {
    position: "absolute",
    top: 8,
    right: 9,
    width: UNREAD_DOT_EDGE,
    height: UNREAD_DOT_EDGE,
    borderRadius: UNREAD_DOT_EDGE / 2,
    borderWidth: 2,
  },
});
