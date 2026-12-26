import { formatRelativeDay } from "@gatepass/core";
import { AppText, Card, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { copy } from "../../../copy/en";
import type { Home } from "../model/homeView";

interface EstateNoticeCardProps {
  announcement: NonNullable<Home["pinnedAnnouncement"]>;
  estateName: string;
  onPress: () => void;
}

/** Pinned estate notice of Home (16): source and day, title, body. Opens Alerts. */
export function EstateNoticeCard({
  announcement,
  estateName,
  onPress,
}: EstateNoticeCardProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${copy.home.notice.cardLabel}. ${announcement.title}. ${announcement.body}`}
      onPress={onPress}
      style={({ pressed }) => ({
        transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
      })}
    >
      <Card style={styles.card}>
        <AppText variant="meta" tone="secondary">
          {copy.home.notice.source(
            estateName,
            formatRelativeDay(announcement.sentAt).toLowerCase(),
          )}
        </AppText>
        <AppText variant="bodyLarge" weight="bold">
          {announcement.title}
        </AppText>
        <AppText variant="bodySmall" tone="secondary">
          {announcement.body}
        </AppText>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({ card: { gap: 4 } });
