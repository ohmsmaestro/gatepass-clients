import { AppText, Icon, useTheme } from "@gatepass/mobile-ui";
import { guardDarkColors, guardDarkSizes } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";

export type IconRowTone = "green" | "amber" | "red" | "grey";

interface IconRowProps {
  /** The icon, already coloured by the caller with `iconRowToneColor`. */
  icon: ReactNode;
  tone?: IconRowTone;
  title: string;
  subtitle?: string;
  /** A pill at the right edge. */
  trailing?: ReactNode;
  /** Makes the row a button and draws a chevron; without it the row cannot be tapped. */
  onPress?: () => void;
  /** Draws the row at half opacity: something that is over or not available. */
  isDimmed?: boolean;
  /** Draws a hairline above the row: every row of a list but the first. */
  hasDivider?: boolean;
}

const ICON_TILE_EDGE = 40;
const DIMMED_OPACITY = 0.5;

const TONE_COLORS: Record<IconRowTone, { background: string; icon: string }> = {
  green: {
    background: guardDarkColors.brand.greenTint,
    icon: guardDarkColors.brand.green,
  },
  amber: {
    background: guardDarkColors.warning.background,
    icon: guardDarkColors.warning.foreground,
  },
  red: {
    background: guardDarkColors.danger.background,
    icon: guardDarkColors.danger.foreground,
  },
  grey: {
    background: guardDarkColors.border.subtle,
    icon: guardDarkColors.text.secondary,
  },
};

/** The stroke colour an icon takes inside a row of this tone. */
export function iconRowToneColor(tone: IconRowTone): string {
  return TONE_COLORS[tone].icon;
}

/**
 * Icon tile, title, subtitle and an optional pill or chevron: the list-card
 * row of 67 (lookup result), 73 (handover, pass list) and the menus. The
 * variants are a pill (`trailing`), a chevron (`onPress`), dimmed
 * (`isDimmed`) and non-tappable (no `onPress`).
 */
export function IconRow({
  icon,
  tone = "green",
  title,
  subtitle,
  trailing,
  onPress,
  isDimmed = false,
  hasDivider = false,
}: IconRowProps) {
  const theme = useTheme();
  const rowContent = (
    <>
      <View
        style={[
          styles.iconTile,
          {
            borderRadius: theme.radii.tile,
            backgroundColor: TONE_COLORS[tone].background,
          },
        ]}
      >
        {icon}
      </View>
      <View style={styles.text}>
        <AppText variant="body" weight="bold">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="label" weight="medium" tone="secondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {onPress ? (
        <Icon
          name="chevronRight"
          size={theme.sizes.iconSmall}
          color={guardDarkColors.text.tertiary}
        />
      ) : null}
    </>
  );
  const rowStyle = [
    styles.row,
    { minHeight: guardDarkSizes.minimumHit },
    isDimmed ? { opacity: DIMMED_OPACITY } : null,
    hasDivider
      ? { borderTopWidth: 1, borderTopColor: guardDarkColors.border.subtle }
      : null,
  ];

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title}
        onPress={onPress}
        android_ripple={{ color: guardDarkColors.border.strong }}
        style={rowStyle}
      >
        {rowContent}
      </Pressable>
    );
  }
  return (
    <View accessible style={rowStyle}>
      {rowContent}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  iconTile: {
    width: ICON_TILE_EDGE,
    height: ICON_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, gap: 2 },
});
