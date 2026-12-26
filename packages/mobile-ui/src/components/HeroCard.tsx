import {
  accentColors,
  coreColors,
  onDarkColors,
  statusColors,
} from "@gatepass/tokens";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "./FocusRingPressable";
import { useReduceMotion } from "../accessibility";
import { ThemeProvider, useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { ConcentricRings } from "./Brand";
import { Icon, type IconName } from "./Icon";

interface HeroCardProps {
  /** Names the summary for screen readers, e.g. "Collections". */
  accessibilityLabel: string;
  children: ReactNode;
}

/**
 * Dark summary card: night green, radius 28, ring decoration. Everything
 * inside is drawn in the `brand` scheme, so text and buttons are light.
 */
export function HeroCard({ accessibilityLabel, children }: HeroCardProps) {
  return (
    <ThemeProvider scheme="brand">
      <HeroCardFrame accessibilityLabel={accessibilityLabel}>
        {children}
      </HeroCardFrame>
    </ThemeProvider>
  );
}

function HeroCardFrame({ accessibilityLabel, children }: HeroCardProps) {
  const theme = useTheme();
  return (
    <View
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.hero,
        {
          borderRadius: theme.radii.hero,
          backgroundColor: theme.colors.background,
        },
      ]}
    >
      <View style={styles.rings}>
        <ConcentricRings innerDiameter={120} ringGap={70} ringCount={3} />
      </View>
      {children}
    </View>
  );
}

export type ProgressSegmentTone =
  /** Lime: paid, collected. */
  | "paid"
  /** Amber: part-paid. */
  | "partPaid"
  /** Dark green on a hero card: outstanding. */
  | "outstanding"
  /** Brand green fill on a light card. */
  | "accent"
  /** Red: late. */
  | "late"
  /** Grey track on a light card: nothing yet, or vacant. */
  | "track";

export interface ProgressSegment {
  /** Share of the bar; the weights need not sum to 100. */
  weight: number;
  tone: ProgressSegmentTone;
}

interface SegmentedProgressBarProps {
  segments: readonly ProgressSegment[];
  /** The text alternative, e.g. "11 paid, 2 part-paid, 2 owing". */
  accessibilityLabel: string;
  /** `regular` = 8 pt bar of a hero or summary card; `thin` = 4 pt row bar. */
  dimension?: "regular" | "thin";
}

const SEGMENT_COLORS: Record<ProgressSegmentTone, string> = {
  paid: coreColors.lime,
  partPaid: statusColors.check.border,
  outstanding: onDarkColors.divider,
  accent: coreColors.green,
  late: statusColors.deny.solid,
  track: statusColors.neutral.border,
};

/** Bar of coloured segments by weight. Segments with no weight are left out. */
export function SegmentedProgressBar({
  segments,
  accessibilityLabel,
  dimension = "regular",
}: SegmentedProgressBarProps) {
  const theme = useTheme();
  const barHeight = dimension === "thin" ? theme.sizes.progressBar : 8;
  const visibleSegments = segments.filter((segment) => segment.weight > 0);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      style={[styles.bar, { height: barHeight }]}
    >
      {visibleSegments.map((segment, segmentPosition) => (
        <View
          key={`${segment.tone}-${segmentPosition}`}
          style={{
            flexGrow: segment.weight,
            flexBasis: 0,
            height: barHeight,
            borderRadius: theme.radii.pill,
            backgroundColor: SEGMENT_COLORS[segment.tone],
          }}
        />
      ))}
    </View>
  );
}

interface ProgressLineProps {
  /** 0 to 100. */
  percent: number;
  tone: ProgressSegmentTone;
  /** Colour of the unfilled part; `outstanding` on a hero card. */
  remainderTone?: ProgressSegmentTone;
  accessibilityLabel: string;
  dimension?: "regular" | "thin";
}

/** Single-fill progress bar, e.g. the 4 pt percent-paid bar of a unit row. */
export function ProgressLine({
  percent,
  tone,
  remainderTone = "track",
  accessibilityLabel,
  dimension = "thin",
}: ProgressLineProps) {
  const filledPercent = Math.max(0, Math.min(100, percent));
  return (
    <SegmentedProgressBar
      dimension={dimension}
      accessibilityLabel={accessibilityLabel}
      segments={[
        { weight: filledPercent, tone },
        { weight: 100 - filledPercent, tone: remainderTone },
      ]}
    />
  );
}

interface InsetLinkRowProps {
  icon?: IconName;
  title: string;
  /** Second line, e.g. "₦900,000 · Fri 27 Dec". */
  detail: string;
  /** Leave out for a row that only informs. */
  onPress?: () => void;
}

/** Inset row inside a hero card: darker panel, radius 16, two lines, chevron. */
export function InsetLinkRow({
  icon,
  title,
  detail,
  onPress,
}: InsetLinkRowProps) {
  const theme = useTheme();
  const rowContent = (
    <>
      {icon ? (
        <Icon
          name={icon}
          size={theme.sizes.iconSmall}
          color={theme.colors.textLabel}
        />
      ) : null}
      <View style={styles.insetText}>
        <AppText variant="label" weight="medium" tone="secondary">
          {title}
        </AppText>
        <AppText variant="bodySmall" weight="semiBold">
          {detail}
        </AppText>
      </View>
      {onPress ? (
        <Icon
          name="chevronRight"
          size={theme.sizes.iconSmall}
          color={theme.colors.textPlaceholder}
        />
      ) : null}
    </>
  );
  const rowStyle = [
    styles.inset,
    {
      minHeight: theme.sizes.touchTarget,
      borderRadius: theme.radii.field,
      backgroundColor: theme.colors.surfaceAlternate,
    },
  ];
  if (!onPress) {
    return (
      <View
        accessible
        accessibilityLabel={`${title}. ${detail}`}
        style={rowStyle}
      >
        {rowContent}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${title}. ${detail}`}
      onPress={onPress}
      style={({ pressed }) => [rowStyle, { opacity: pressed ? 0.8 : 1 }]}
    >
      {rowContent}
    </Pressable>
  );
}

export interface StatItem {
  /** The number as shown: "15", "₦31.2m". */
  value: string;
  label: string;
  /** Draws the number in amber, e.g. a vacant count above zero. */
  isHighlighted?: boolean;
}

interface StatTripletProps {
  stats: readonly StatItem[];
}

/** Two or three statistics side by side: 20 pt numbers over 12 pt labels. */
export function StatTriplet({ stats }: StatTripletProps) {
  const theme = useTheme();
  const isOnDark = theme.schemeName !== "light";
  return (
    <View style={styles.stats}>
      {stats.map((stat) => (
        <View
          key={stat.label}
          accessible
          accessibilityLabel={`${stat.label}: ${stat.value}`}
          style={styles.stat}
        >
          <AppText
            style={{
              fontFamily: theme.fonts.numeric.bold,
              fontSize: theme.fontSizes.statistic - 2,
              fontVariant: ["tabular-nums"],
              color: stat.isHighlighted
                ? isOnDark
                  ? statusColors.check.border
                  : statusColors.check.solid
                : theme.colors.textPrimary,
            }}
          >
            {stat.value}
          </AppText>
          <AppText variant="meta" tone="secondary">
            {stat.label}
          </AppText>
        </View>
      ))}
    </View>
  );
}

export type ActionTileTint = "green" | "purple" | "amber" | "navy";

export interface QuickAction {
  key: string;
  label: string;
  icon: IconName;
  tint: ActionTileTint;
  onPress: () => void;
  /** Drawn dimmed and not tappable (the estate paused gate access). */
  isDisabled?: boolean;
}

interface QuickActionGridProps {
  /** Names the group for screen readers, e.g. "Quick actions". */
  accessibilityLabel: string;
  actions: readonly QuickAction[];
}

const ACTION_TILE_EDGE = 60;
const ACTION_COLUMN_COUNT = 4;

const TILE_TINTS: Record<ActionTileTint, { background: string; icon: string }> =
  {
    green: { background: statusColors.allow.tint, icon: coreColors.green },
    purple: {
      background: accentColors.purple.background,
      icon: accentColors.purple.text,
    },
    amber: {
      background: statusColors.check.tint,
      icon: statusColors.check.text,
    },
    navy: {
      background: accentColors.navy.background,
      icon: accentColors.navy.text,
    },
  };

/**
 * Row of icon tiles with 13 pt labels, four columns wide. With fewer than
 * four actions (a caretaker's view) the tiles keep their column width.
 */
export function QuickActionGrid({
  accessibilityLabel,
  actions,
}: QuickActionGridProps) {
  const theme = useTheme();
  const isReduceMotionEnabled = useReduceMotion();
  const emptyColumnCount = Math.max(0, ACTION_COLUMN_COUNT - actions.length);
  return (
    <View accessibilityLabel={accessibilityLabel} style={styles.actions}>
      {actions.map((action) => {
        const tint = TILE_TINTS[action.tint];
        return (
          <Pressable
            key={action.key}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            accessibilityState={{ disabled: action.isDisabled === true }}
            disabled={action.isDisabled === true}
            onPress={action.onPress}
            style={({ pressed }) => [
              styles.action,
              {
                opacity: action.isDisabled === true ? 0.4 : 1,
                transform: [
                  {
                    scale:
                      pressed && !isReduceMotionEnabled
                        ? theme.motion.pressScale
                        : 1,
                  },
                ],
              },
            ]}
          >
            <View
              style={[
                styles.actionTile,
                {
                  borderRadius: theme.radii.card,
                  backgroundColor: tint.background,
                },
              ]}
            >
              <Icon name={action.icon} color={tint.icon} />
            </View>
            <AppText
              variant="label"
              weight="semiBold"
              align="center"
              numberOfLines={1}
            >
              {action.label}
            </AppText>
          </Pressable>
        );
      })}
      {Array.from({ length: emptyColumnCount }, (_, columnPosition) => (
        <View key={`empty-${columnPosition}`} style={styles.action} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { padding: 20, gap: 12, overflow: "hidden" },
  rings: {
    position: "absolute",
    top: -90,
    right: -90,
    width: 260,
    height: 260,
  },
  bar: { flexDirection: "row", gap: 3, alignItems: "center" },
  inset: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  insetText: { flex: 1, gap: 1 },
  stats: { flexDirection: "row", gap: 12 },
  stat: { flex: 1, gap: 2 },
  actions: { flexDirection: "row", gap: 8 },
  action: { flex: 1, alignItems: "center", gap: 8 },
  actionTile: {
    width: ACTION_TILE_EDGE,
    height: ACTION_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
});
