import { lineColors, statusColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { type DimensionValue, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { BottomSheet } from "./BottomSheet";
import { Button } from "./Button";
import { Card } from "./Card";
import { Icon, type IconName } from "./Icon";

/**
 * The state kit: the only components used for states the design does not
 * draw (loading, empty, error, offline, confirm). Built from tokens.
 */

interface SkeletonBlockProps {
  height: number;
  width?: DimensionValue;
  /** `card` 20, `hero` 28, `line` fully rounded. */
  shape?: "card" | "hero" | "line";
}

/** One grey placeholder block. */
export function SkeletonBlock({
  height,
  width = "100%",
  shape = "line",
}: SkeletonBlockProps) {
  const theme = useTheme();
  return (
    <View
      style={{
        height,
        width,
        borderRadius:
          shape === "hero"
            ? theme.radii.hero
            : shape === "card"
              ? theme.radii.card
              : theme.radii.small,
        backgroundColor: lineColors.hairline,
      }}
    />
  );
}

interface SkeletonGroupProps {
  /** Read once by screen readers, e.g. "Loading properties". */
  accessibilityLabel: string;
  children: ReactNode;
}

/** Wraps the skeleton of a screen so it is announced as one loading region. */
export function SkeletonGroup({
  accessibilityLabel,
  children,
}: SkeletonGroupProps) {
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy: true }}
      style={styles.skeletonGroup}
    >
      {children}
    </View>
  );
}

/** Skeleton shaped like a dark hero card. */
export function SkeletonHero({ height = 220 }: { height?: number }) {
  return <SkeletonBlock height={height} shape="hero" />;
}

/** Skeleton shaped like a list card with rows. */
export function SkeletonListCard({ rowCount = 3 }: { rowCount?: number }) {
  const theme = useTheme();
  return (
    <Card isPadded={false}>
      {Array.from({ length: rowCount }, (_, rowPosition) => (
        <View
          key={rowPosition}
          style={[
            styles.skeletonRow,
            rowPosition > 0
              ? { borderTopWidth: 1, borderTopColor: theme.colors.hairline }
              : null,
          ]}
        >
          <SkeletonBlock height={40} width={40} />
          <View style={styles.skeletonRowText}>
            <SkeletonBlock height={14} width="60%" />
            <SkeletonBlock height={10} width="40%" />
          </View>
        </View>
      ))}
    </Card>
  );
}

/** Skeleton shaped like a key/value card. */
export function SkeletonKeyValueCard({ rowCount = 3 }: { rowCount?: number }) {
  const theme = useTheme();
  return (
    <Card isPadded={false}>
      {Array.from({ length: rowCount }, (_, rowPosition) => (
        <View
          key={rowPosition}
          style={[
            styles.skeletonRow,
            styles.skeletonKeyValueRow,
            rowPosition > 0
              ? { borderTopWidth: 1, borderTopColor: theme.colors.hairline }
              : null,
          ]}
        >
          <SkeletonBlock height={12} width="28%" />
          <SkeletonBlock height={12} width="36%" />
        </View>
      ))}
    </Card>
  );
}

interface StateAction {
  label: string;
  onPress: () => void;
}

interface EmptyStateProps {
  icon?: IconName;
  title: string;
  body?: string;
  action?: StateAction;
  /** `inline` sits inside a card or under a filter; `block` fills a screen area. */
  variant?: "block" | "inline";
}

/** Nothing to show yet: icon tile, title, body and an optional button. */
export function EmptyState({
  icon = "home",
  title,
  body,
  action,
  variant = "block",
}: EmptyStateProps) {
  const theme = useTheme();
  if (variant === "inline") {
    return (
      <View accessible style={styles.inlineEmpty}>
        <AppText variant="bodySmall" tone="secondary" align="center">
          {title}
        </AppText>
      </View>
    );
  }
  return (
    <View style={styles.state}>
      <View
        style={[
          styles.stateTile,
          {
            borderRadius: theme.radii.card,
            backgroundColor: statusColors.allow.tint,
          },
        ]}
      >
        <Icon name={icon} color={theme.colors.accent} />
      </View>
      <AppText variant="section" align="center">
        {title}
      </AppText>
      {body ? (
        <AppText variant="bodySmall" tone="secondary" align="center">
          {body}
        </AppText>
      ) : null}
      {action ? (
        <Button
          label={action.label}
          dimension="medium"
          isBlock={false}
          onPress={action.onPress}
          style={styles.stateButton}
        />
      ) : null}
    </View>
  );
}

interface ErrorStateProps {
  title: string;
  body?: string;
  retryLabel?: string;
  onRetryPress?: () => void;
  isRetrying?: boolean;
  /** Small grey text for support, e.g. "Reference 7f3a…". */
  traceText?: string;
}

/** A read failed and there is nothing saved to show. */
export function ErrorState({
  title,
  body,
  retryLabel,
  onRetryPress,
  isRetrying = false,
  traceText,
}: ErrorStateProps) {
  const theme = useTheme();
  return (
    <View accessibilityRole="alert" style={styles.state}>
      <View
        style={[
          styles.stateTile,
          {
            borderRadius: theme.radii.card,
            backgroundColor: statusColors.check.tint,
          },
        ]}
      >
        <Icon name="warning" color={statusColors.check.text} />
      </View>
      <AppText variant="section" align="center">
        {title}
      </AppText>
      {body ? (
        <AppText variant="bodySmall" tone="secondary" align="center">
          {body}
        </AppText>
      ) : null}
      {retryLabel && onRetryPress ? (
        <Button
          label={retryLabel}
          variant="secondary"
          dimension="medium"
          isBlock={false}
          isLoading={isRetrying}
          onPress={onRetryPress}
          style={styles.stateButton}
        />
      ) : null}
      {traceText ? (
        <AppText variant="meta" tone="placeholder" align="center" selectable>
          {traceText}
        </AppText>
      ) : null}
    </View>
  );
}

interface OfflineBannerProps {
  /** "You’re offline. Showing what we saved 2:14 pm." */
  message: string;
  /** "Try again"; leave out for a banner that only informs. */
  retryLabel?: string;
  onRetryPress?: () => void;
}

/** Stale-data strip above a screen's content while there is no connection. */
export function OfflineBanner({
  message,
  retryLabel,
  onRetryPress,
}: OfflineBannerProps) {
  const theme = useTheme();
  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[
        styles.offline,
        {
          borderRadius: theme.radii.tile,
          backgroundColor: statusColors.neutral.background,
        },
      ]}
    >
      <Icon
        name="info"
        size={theme.sizes.iconSmall}
        color={theme.colors.textLabel}
      />
      <AppText
        variant="label"
        weight="medium"
        tone="label"
        style={styles.offlineText}
      >
        {message}
      </AppText>
      {retryLabel && onRetryPress ? (
        <AppText
          variant="label"
          weight="bold"
          tone="accent"
          accessibilityRole="button"
          onPress={onRetryPress}
          suppressHighlighting
        >
          {retryLabel}
        </AppText>
      ) : null}
    </View>
  );
}

interface ConfirmSheetProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  /** Red confirm button: the action removes or ends something. */
  isDestructive?: boolean;
  isConfirming?: boolean;
}

/**
 * Confirmation the design does not draw ("Cancel this invite?", "Discard
 * changes?"): a bottom sheet with the question, a confirm button and a way
 * out. It cannot be dismissed while the action is running.
 */
export function ConfirmSheet({
  isOpen,
  onClose,
  title,
  body,
  confirmLabel,
  cancelLabel,
  onConfirm,
  isDestructive = false,
  isConfirming = false,
}: ConfirmSheetProps) {
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      isDismissible={!isConfirming}
    >
      <View style={styles.confirm}>
        {body ? <AppText tone="secondary">{body}</AppText> : null}
        <Button
          label={confirmLabel}
          variant={isDestructive ? "destructive" : "primary"}
          isLoading={isConfirming}
          onPress={onConfirm}
        />
        <Button
          label={cancelLabel}
          variant="secondary"
          dimension="medium"
          disabled={isConfirming}
          onPress={onClose}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  skeletonGroup: { gap: 16 },
  skeletonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
  },
  skeletonKeyValueRow: { justifyContent: "space-between" },
  skeletonRowText: { flex: 1, gap: 8 },
  state: {
    alignItems: "center",
    gap: 10,
    paddingVertical: 32,
    paddingHorizontal: 12,
  },
  stateTile: {
    width: 60,
    height: 60,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  stateButton: { alignSelf: "center", marginTop: 8 },
  inlineEmpty: { paddingVertical: 24, paddingHorizontal: 16 },
  offline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  offlineText: { flex: 1 },
  confirm: { gap: 12 },
});
