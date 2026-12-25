import {
  AppText,
  Icon,
  type IconName,
  SkeletonBlock,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { AccountSubLine } from "../model/accountOverview";

const ICON_TILE_EDGE_LENGTH = 40;
const SUB_LINE_SKELETON_HEIGHT = 12;
const SUB_LINE_SKELETON_WIDTH = 150;

interface AccountRowProps {
  icon: IconName;
  title: string;
  /** The grey line under the title: fixed words, or one that loads. */
  subLine?: AccountSubLine | string;
  /** "On" / "Off" before the chevron. */
  pill?: { label: string; tone: "allow" | "neutral" };
  /** Red icon and title: "Sign out" on 142. */
  isDestructive?: boolean;
  onPress: () => void;
}

/**
 * One row of the list cards on 137 and 142: icon tile, title, a sub-line
 * that may still be loading (a short skeleton, never a blocked row), an
 * optional pill and the chevron. Goes inside a `ListCard`.
 */
export function AccountRow({
  icon,
  title,
  subLine,
  pill,
  isDestructive = false,
  onPress,
}: AccountRowProps) {
  const theme = useTheme();
  const resolvedSubLine: AccountSubLine =
    subLine === undefined
      ? { state: "hidden" }
      : typeof subLine === "string"
        ? { state: "ready", text: subLine }
        : subLine;
  const subLineText =
    resolvedSubLine.state === "ready" ? resolvedSubLine.text : null;
  const accessibilityLabel = [
    title,
    subLineText ??
      (resolvedSubLine.state === "loading" ? copy.s137.loadingDetail : null),
    pill?.label,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          paddingHorizontal: theme.spacing.cardPadding,
          minHeight: theme.sizes.touchTarget,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View
        style={[
          styles.iconTile,
          {
            borderRadius: theme.radii.tile,
            backgroundColor: isDestructive
              ? theme.colors.status.deny.background
              : theme.colors.background,
          },
        ]}
      >
        <Icon
          name={icon}
          size={theme.sizes.icon - 4}
          color={
            isDestructive
              ? theme.colors.status.deny.solid
              : theme.colors.textPrimary
          }
        />
      </View>
      <View style={styles.text}>
        <AppText
          variant="body"
          weight="semiBold"
          tone={isDestructive ? "deny" : "primary"}
          numberOfLines={1}
        >
          {title}
        </AppText>
        {resolvedSubLine.state === "ready" ? (
          <AppText
            variant="meta"
            tone={resolvedSubLine.isWarning ? "check" : "secondary"}
            numberOfLines={2}
          >
            {resolvedSubLine.text}
          </AppText>
        ) : resolvedSubLine.state === "loading" ? (
          <View style={styles.skeleton}>
            <SkeletonBlock
              height={SUB_LINE_SKELETON_HEIGHT}
              width={SUB_LINE_SKELETON_WIDTH}
              shape="line"
            />
          </View>
        ) : null}
      </View>
      {pill ? <StatusPill tone={pill.tone} label={pill.label} /> : null}
      <Icon
        name="chevronRight"
        size={theme.sizes.iconSmall}
        color={theme.colors.textPlaceholder}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  iconTile: {
    width: ICON_TILE_EDGE_LENGTH,
    height: ICON_TILE_EDGE_LENGTH,
    alignItems: "center",
    justifyContent: "center",
  },
  text: { flex: 1, gap: 2 },
  skeleton: { paddingVertical: 3 },
});
