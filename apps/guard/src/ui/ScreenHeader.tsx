import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

interface ScreenHeaderProps {
  /** Omit for a screen with no way back. */
  onBackPress?: () => void;
  /** Screen-reader words for the back button. */
  backLabel: string;
  title?: string;
  /** A pill at the right edge: gate, sync status, date. */
  trailing?: ReactNode;
}

const BACK_BUTTON_EDGE = 42;

/** Round back button, title and an optional right pill (71, 73). */
export function ScreenHeader({
  onBackPress,
  backLabel,
  title,
  trailing,
}: ScreenHeaderProps) {
  const theme = useTheme();
  return (
    <View style={styles.header}>
      {onBackPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={backLabel}
          onPress={onBackPress}
          hitSlop={(guardDarkSizes.minimumHit - BACK_BUTTON_EDGE) / 2}
          android_ripple={{ color: guardDarkColors.border.strong, radius: 24 }}
          style={[
            styles.backButton,
            {
              borderRadius: theme.radii.pill,
              borderColor: guardDarkColors.border.subtle,
              backgroundColor: guardDarkColors.background.card,
            },
          ]}
        >
          <Icon name="chevronLeft" size={20} />
        </Pressable>
      ) : null}
      <View style={styles.title}>
        {title ? (
          <AppText variant="heading" numberOfLines={1}>
            {title}
          </AppText>
        ) : null}
      </View>
      {trailing}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: BACK_BUTTON_EDGE,
  },
  backButton: {
    width: BACK_BUTTON_EDGE,
    height: BACK_BUTTON_EDGE,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  title: { flex: 1 },
});
