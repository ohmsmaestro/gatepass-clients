import type { ColorSchemeName } from "@gatepass/tokens";
import { type ReactNode, useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  Animated,
  Easing,
  StyleSheet,
  View,
} from "react-native";
import { ThemeProvider, useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { ConcentricRings } from "./Brand";
import { Button } from "./Button";
import { Icon, type IconName } from "./Icon";
import { KeyValueCard, type KeyValueRow } from "./KeyValueCard";
import { Screen } from "./Screen";

interface ResultAction {
  label: string;
  onPress: () => void;
}

interface ResultScreenProps {
  /** `success` green (default), `light` for red or amber results on paper. */
  scheme?: ColorSchemeName;
  /** Glyph inside the 96 pt circle; defaults to a tick. */
  iconName?: IconName;
  /**
   * Colour of the icon circle: `accent` is the scheme's own (default);
   * `deny` is the red-tinted circle of a cancelled result on paper and
   * `check` the amber one; `neutral` is the grey circle of a result that
   * is neither good nor bad news (tenant 63).
   */
  tone?: "accent" | "deny" | "check" | "neutral";
  heading: string;
  body?: string;
  /** White summary card of label / value rows under the body. */
  summaryRows?: readonly KeyValueRow[];
  /** Any other summary content, e.g. a receipt. */
  children?: ReactNode;
  primaryAction: ResultAction;
  secondaryAction?: ResultAction;
  /** Draws the second action as an outline button ("Choose another way to pay") instead of a text button. */
  secondaryActionVariant?: "text" | "secondary";
  /** A text link under the buttons: "Get help". */
  tertiaryAction?: ResultAction;
  /** Drawn in place of the buttons, e.g. two buttons side by side (tenant 38). */
  footer?: ReactNode;
}

const BADGE_ICON_RATIO = 0.42;
/** The heading, the body, the summary card and any other content. */
const STAGGERED_BLOCK_COUNT = 4;
/** How far a block rises while it fades in. */
const FADE_UP_DISTANCE = 12;
const FADE_UP_DURATION_MILLISECONDS = 320;

/**
 * Full-screen result template the design repeats after every completed
 * flow: concentric circles, icon circle that pops in, 28 pt heading, body,
 * summary card, primary button and an optional text button. The heading,
 * the body and the summary fade up one after the other behind the badge.
 * With reduced motion on, everything is simply there.
 */
export function ResultScreen({
  scheme = "success",
  ...contentProps
}: ResultScreenProps) {
  return (
    <Screen
      scheme={scheme}
      margin="flow"
      footer={contentProps.footer ?? <ResultActions {...contentProps} />}
    >
      <ResultContent {...contentProps} />
    </Screen>
  );
}

function ResultContent({
  iconName = "check",
  tone = "accent",
  heading,
  body,
  summaryRows,
  children,
}: Omit<ResultScreenProps, "scheme">) {
  const theme = useTheme();
  const badgeColors =
    tone === "accent"
      ? { background: theme.colors.accent, icon: theme.colors.background }
      : {
          background: theme.colors.status[tone].background,
          icon:
            tone === "neutral"
              ? theme.colors.status.neutral.text
              : theme.colors.status[tone].solid,
        };
  const badgeScale = useRef(new Animated.Value(0.6)).current;
  const blockEntrances = useRef(
    Array.from({ length: STAGGERED_BLOCK_COUNT }, () => new Animated.Value(0)),
  ).current;

  useEffect(() => {
    let isCancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then(
      (isReduceMotionEnabled) => {
        if (isCancelled) {
          return;
        }
        if (isReduceMotionEnabled) {
          badgeScale.setValue(1);
          for (const blockEntrance of blockEntrances) {
            blockEntrance.setValue(1);
          }
          return;
        }
        const [controlX1, controlY1, controlX2, controlY2] =
          theme.motion.easing;
        const easing = Easing.bezier(
          controlX1,
          controlY1,
          controlX2,
          controlY2,
        );
        Animated.timing(badgeScale, {
          toValue: 1,
          duration: theme.motion.resultPopDurationMilliseconds,
          easing,
          useNativeDriver: true,
        }).start();
        Animated.stagger(
          theme.motion.staggerStepMilliseconds,
          blockEntrances.map((blockEntrance) =>
            Animated.timing(blockEntrance, {
              toValue: 1,
              duration: FADE_UP_DURATION_MILLISECONDS,
              easing,
              useNativeDriver: true,
            }),
          ),
        ).start();
      },
    );
    return () => {
      isCancelled = true;
    };
  }, [badgeScale, blockEntrances, theme.motion]);

  /** Opacity and rise of the block at `blockPosition` (0 is the heading). */
  function fadeUpStyle(blockPosition: number) {
    const blockEntrance = blockEntrances[blockPosition];
    if (blockEntrance === undefined) {
      return null;
    }
    return {
      opacity: blockEntrance,
      transform: [
        {
          translateY: blockEntrance.interpolate({
            inputRange: [0, 1],
            outputRange: [FADE_UP_DISTANCE, 0],
          }),
        },
      ],
    };
  }

  return (
    <View style={styles.content}>
      <View style={styles.badgeArea}>
        <ConcentricRings
          innerDiameter={theme.sizes.resultBadge + 64}
          ringGap={72}
        />
        <Animated.View
          style={[
            styles.badge,
            {
              width: theme.sizes.resultBadge,
              height: theme.sizes.resultBadge,
              borderRadius: theme.radii.pill,
              backgroundColor: badgeColors.background,
              transform: [{ scale: badgeScale }],
            },
          ]}
        >
          <Icon
            name={iconName}
            size={Math.round(theme.sizes.resultBadge * BADGE_ICON_RATIO)}
            color={badgeColors.icon}
            strokeWidth={2.2}
          />
        </Animated.View>
      </View>
      <Animated.View style={fadeUpStyle(0)}>
        <AppText variant="flowHeading" align="center">
          {heading}
        </AppText>
      </Animated.View>
      {body ? (
        <Animated.View style={fadeUpStyle(1)}>
          <AppText tone="secondary" align="center">
            {body}
          </AppText>
        </Animated.View>
      ) : null}
      {summaryRows && summaryRows.length > 0 ? (
        <Animated.View style={[styles.summary, fadeUpStyle(2)]}>
          <ThemeProvider scheme="light">
            <KeyValueCard rows={summaryRows} />
          </ThemeProvider>
        </Animated.View>
      ) : null}
      {children ? (
        <Animated.View style={[styles.summary, fadeUpStyle(3)]}>
          {children}
        </Animated.View>
      ) : null}
    </View>
  );
}

function ResultActions({
  primaryAction,
  secondaryAction,
  secondaryActionVariant = "text",
  tertiaryAction,
}: Omit<ResultScreenProps, "scheme">) {
  return (
    <View style={styles.actions}>
      <Button label={primaryAction.label} onPress={primaryAction.onPress} />
      {secondaryAction ? (
        <Button
          variant={secondaryActionVariant}
          dimension={secondaryActionVariant === "text" ? "medium" : "large"}
          label={secondaryAction.label}
          onPress={secondaryAction.onPress}
        />
      ) : null}
      {tertiaryAction ? (
        <Button
          variant="text"
          dimension="medium"
          label={tertiaryAction.label}
          onPress={tertiaryAction.onPress}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
  },
  badgeArea: {
    alignSelf: "stretch",
    alignItems: "center",
    justifyContent: "center",
    height: 220,
    overflow: "hidden",
  },
  badge: { alignItems: "center", justifyContent: "center" },
  summary: { alignSelf: "stretch", marginTop: 8 },
  actions: { gap: 4 },
});
