import { accentColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

interface MessageBubbleProps {
  /** The message; nest `MessageBubbleStrong` for the bold part. */
  children: ReactNode;
}

const BUBBLE_TAIL_RADIUS = 4;

/** Preview of a message the tenant will receive: pale green bubble, one square corner. */
export function MessageBubble({ children }: MessageBubbleProps) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.bubble,
        {
          backgroundColor: accentColors.bubble.background,
          borderRadius: theme.radii.card,
          borderBottomLeftRadius: BUBBLE_TAIL_RADIUS,
        },
      ]}
    >
      <Text
        style={{
          color: accentColors.bubble.text,
          fontFamily: theme.fonts.interface.regular,
          fontSize: theme.fontSizes.bodySmall,
          lineHeight: Math.round(theme.fontSizes.bodySmall * 1.5),
        }}
      >
        {children}
      </Text>
    </View>
  );
}

/** Bold words inside a `MessageBubble`. */
export function MessageBubbleStrong({ children }: { children: ReactNode }) {
  const theme = useTheme();
  return (
    <Text style={{ fontFamily: theme.fonts.interface.bold }}>{children}</Text>
  );
}

const styles = StyleSheet.create({
  bubble: { paddingHorizontal: 16, paddingVertical: 12, alignSelf: "stretch" },
});
