import { AppText, useTheme } from "@gatepass/mobile-ui";
import { accentColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";

interface SupportMessageBubbleProps {
  /** `USER` right in pale green, `AGENT` left on white, `SYSTEM` a centred note. */
  sender: "USER" | "AGENT" | "SYSTEM";
  body: string;
  /** "Today, 2:14 pm" under the bubble. */
  sentAt: string;
  /** Read by screen readers in place of the parts. */
  accessibilityLabel: string;
}

const BUBBLE_TAIL_RADIUS = 4;

/** One message of the support chat. */
export function SupportMessageBubble({
  sender,
  body,
  sentAt,
  accessibilityLabel,
}: SupportMessageBubbleProps) {
  const theme = useTheme();
  if (sender === "SYSTEM") {
    return (
      <View accessible accessibilityLabel={body} style={styles.systemNote}>
        <AppText variant="meta" tone="secondary" align="center">
          {body}
        </AppText>
      </View>
    );
  }
  const isFromUser = sender === "USER";
  return (
    <View
      accessible
      accessibilityLabel={accessibilityLabel}
      style={[styles.message, isFromUser ? styles.fromUser : styles.fromAgent]}
    >
      <View
        style={[
          styles.bubble,
          { borderRadius: theme.radii.card },
          isFromUser
            ? {
                backgroundColor: accentColors.bubble.background,
                borderColor: accentColors.bubble.background,
                borderBottomRightRadius: BUBBLE_TAIL_RADIUS,
              }
            : {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                borderBottomLeftRadius: BUBBLE_TAIL_RADIUS,
              },
        ]}
      >
        <AppText
          variant="bodySmall"
          selectable
          style={isFromUser ? { color: accentColors.bubble.text } : undefined}
        >
          {body}
        </AppText>
      </View>
      <AppText variant="meta" tone="secondary">
        {sentAt}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  message: { maxWidth: "84%", gap: 4 },
  fromUser: { alignSelf: "flex-end", alignItems: "flex-end" },
  fromAgent: { alignSelf: "flex-start", alignItems: "flex-start" },
  bubble: { paddingHorizontal: 16, paddingVertical: 12, borderWidth: 1 },
  systemNote: { alignSelf: "center", paddingHorizontal: 24 },
});
