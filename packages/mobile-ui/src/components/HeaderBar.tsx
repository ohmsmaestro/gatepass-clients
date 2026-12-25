import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { IconButton } from "./IconButton";

interface HeaderBarProps {
  /** Centred 17 pt title; leave out for a bar with only the back button. */
  title?: string;
  onBackPress?: () => void;
  backAccessibilityLabel?: string;
  /** Right-hand action: icon button, text link or chip. */
  rightSlot?: ReactNode;
}

/** Sub-screen bar: round back button, centred title, optional right action. */
export function HeaderBar({
  title,
  onBackPress,
  backAccessibilityLabel = "Back",
  rightSlot,
}: HeaderBarProps) {
  const theme = useTheme();
  return (
    <View style={[styles.bar, { minHeight: theme.sizes.touchTarget }]}>
      <View style={styles.side}>
        {onBackPress ? (
          <IconButton
            icon="chevronLeft"
            accessibilityLabel={backAccessibilityLabel}
            onPress={onBackPress}
          />
        ) : null}
      </View>
      <View style={styles.title}>
        {title ? (
          <AppText variant="headerTitle" align="center" numberOfLines={1}>
            {title}
          </AppText>
        ) : null}
      </View>
      <View style={[styles.side, styles.rightSide]}>{rightSlot}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  side: { minWidth: 64, alignItems: "flex-start" },
  rightSide: { alignItems: "flex-end" },
  title: { flex: 1 },
});
