import { accentColors, coreColors, statusColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";

interface AvatarProps {
  /** One or two letters, e.g. "AO". */
  initials: string;
  /**
   * `lime` on night-green screens, `dark` tile on cards, `tint` green pastel.
   * The pastel pairs by visitor type: `tint` guest, `amber` delivery,
   * `purple` staff, `navy` walk-in or driver, `pink` event.
   */
  tone?: AvatarTone;
  shape?: "circle" | "tile";
  /** `large` 72 pt, `small` 44 pt, `compact` the 40 pt avatar of a list row. */
  dimension?: "large" | "small" | "compact";
  /**
   * Edge length in points for the sizes the three names do not cover
   * (36 to 96: the 36 pt header avatar, the 96 pt profile photo). Wins
   * over `dimension`; the initials scale with it.
   */
  size?: number;
}

export type AvatarTone =
  | "lime"
  | "dark"
  | "tint"
  | "amber"
  | "purple"
  | "navy"
  | "pink";

const COMPACT_EDGE_LENGTH = 40;
const MINIMUM_EDGE_LENGTH = 36;
const MAXIMUM_EDGE_LENGTH = 96;
/** From this edge length up the initials are drawn at heading size. */
const HEADING_INITIALS_FROM = 64;

const AVATAR_COLORS: Record<AvatarTone, { background: string; text: string }> =
  {
    lime: { background: coreColors.lime, text: coreColors.nightGreen },
    dark: { background: coreColors.nightGreen, text: coreColors.lime },
    tint: { background: statusColors.allow.tint, text: coreColors.green },
    amber: {
      background: statusColors.check.background,
      text: statusColors.check.text,
    },
    purple: {
      background: accentColors.purple.background,
      text: accentColors.purple.text,
    },
    navy: {
      background: accentColors.blue.background,
      text: accentColors.navy.text,
    },
    pink: {
      background: accentColors.pink.background,
      text: accentColors.pink.text,
    },
  };

/** Initials avatar. Hidden from screen readers: the name beside it is read. */
export function Avatar({
  initials,
  tone = "tint",
  shape = "circle",
  dimension = "small",
  size,
}: AvatarProps) {
  const theme = useTheme();
  const edgeLength =
    size === undefined
      ? {
          large: theme.sizes.avatar,
          small: theme.sizes.avatarSmall,
          compact: COMPACT_EDGE_LENGTH,
        }[dimension]
      : Math.min(MAXIMUM_EDGE_LENGTH, Math.max(MINIMUM_EDGE_LENGTH, size));
  const hasLargeInitials =
    size === undefined
      ? dimension === "large"
      : edgeLength >= HEADING_INITIALS_FROM;
  const colors = AVATAR_COLORS[tone];

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.avatar,
        {
          width: edgeLength,
          height: edgeLength,
          borderRadius:
            shape === "circle" ? theme.radii.pill : theme.radii.tile,
          backgroundColor: colors.background,
        },
      ]}
    >
      <AppText
        variant={hasLargeInitials ? "heading" : "body"}
        weight="bold"
        style={{ color: colors.text }}
      >
        {initials}
      </AppText>
    </View>
  );
}

/** "Emeka Okafor" → "EO"; a single name gives one letter. */
export function initialsOf(fullName: string): string {
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean);
  const firstInitial = nameParts[0]?.[0] ?? "";
  const lastInitial =
    nameParts.length > 1 ? (nameParts[nameParts.length - 1]?.[0] ?? "") : "";
  return `${firstInitial}${lastInitial}`.toUpperCase();
}

const styles = StyleSheet.create({
  avatar: { alignItems: "center", justifyContent: "center" },
});
