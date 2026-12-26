import { formatCountdown } from "@gatepass/core";
import {
  AppText,
  Button,
  RingProgress,
  Screen,
  useTheme,
} from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import {
  type WalkInCountdown,
  type WalkInStage,
  type WalkInTimes,
  ladderOffsetsSeconds,
} from "../../../domain/walkin/walkInFlow";
import { copy } from "../../../i18n/en";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";

interface WalkInWaitingProps {
  unitLabel: string;
  visitorName: string;
  visitorFirstName: string;
  purposeLabel: string;
  hostFirstName: string;
  /** The household member asked in the last step; `null` when unknown. */
  householdFirstName: string | null;
  times: WalkInTimes;
  countdown: WalkInCountdown;
  stage: WalkInStage;
  onBackPress: () => void;
  onTryOtherPress: () => void;
  onCallPress: () => void;
  onCancelPress: () => void;
}

const RING_DIAMETER = 176;
const RING_STROKE = 10;
const COUNT_FONT_SIZE = 56;

/**
 * State B of 84: the countdown to the next step of the ladder, what is
 * being tried now, and the three steps with their offsets. The ring counts
 * whole seconds to the platform's own instants.
 */
export function WalkInWaiting({
  unitLabel,
  visitorName,
  visitorFirstName,
  purposeLabel,
  hostFirstName,
  householdFirstName,
  times,
  countdown,
  stage,
  onBackPress,
  onTryOtherPress,
  onCallPress,
  onCancelPress,
}: WalkInWaitingProps) {
  const theme = useTheme();
  const stageText = [
    copy.walkIn.stagePush(hostFirstName),
    copy.walkIn.stageCall(hostFirstName),
    copy.walkIn.stageHousehold(householdFirstName),
  ][stage];
  const ladderOffsets = ladderOffsetsSeconds(times);
  const ladderRows = [
    copy.walkIn.ladderPush,
    copy.walkIn.ladderCall(hostFirstName),
    copy.walkIn.ladderHousehold(householdFirstName),
  ];

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <View style={styles.bottomBar}>
          <View style={styles.flexible}>
            <Button
              variant="secondary"
              label={copy.walkIn.cancelRequest}
              onPress={onCancelPress}
            />
          </View>
          <View style={styles.flexible}>
            <Button label={copy.walkIn.callResident} onPress={onCallPress} />
          </View>
        </View>
      }
    >
      <ScreenHeader
        backLabel={copy.common.back}
        onBackPress={onBackPress}
        title={copy.walkIn.waitingTitle(unitLabel)}
      />
      <AppText tone="secondary" style={styles.subtitle}>
        {copy.walkIn.waitingSubtitle(visitorName, purposeLabel)}
      </AppText>

      <View style={styles.ring}>
        <RingProgress
          fraction={countdown.secondsLeft / countdown.totalSeconds}
          diameter={RING_DIAMETER}
          strokeWidth={RING_STROKE}
          tone="check"
          accessibilityLabel={`${countdown.secondsLeft} ${copy.walkIn.secondsLeft}`}
        >
          <AppText
            style={{
              fontFamily: theme.fonts.numeric.bold,
              fontVariant: ["tabular-nums"],
              fontSize: COUNT_FONT_SIZE,
              lineHeight: COUNT_FONT_SIZE + 6,
              color: guardDarkColors.warning.foreground,
            }}
          >
            {countdown.secondsLeft}
          </AppText>
          <AppText variant="label" weight="medium" tone="secondary">
            {copy.walkIn.secondsLeft}
          </AppText>
        </RingProgress>
      </View>

      <View style={styles.text}>
        <AppText variant="heading" align="center" accessibilityRole="header">
          {copy.walkIn.askingHeading(hostFirstName, visitorFirstName)}
        </AppText>
        <AppText
          tone="secondary"
          align="center"
          accessibilityLiveRegion="polite"
        >
          {stageText}
        </AppText>
      </View>

      <ListCard style={styles.ladder}>
        {ladderRows.map((ladderRow, rowStage) => {
          const isCurrent = rowStage === stage;
          const isPast = rowStage < stage;
          return (
            <View
              key={ladderRow}
              style={[
                styles.ladderRow,
                { opacity: rowStage > stage ? 0.45 : 1 },
              ]}
            >
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: isCurrent
                      ? guardDarkColors.warning.foreground
                      : isPast
                        ? guardDarkColors.text.tertiary
                        : guardDarkColors.border.strong,
                  },
                ]}
              />
              <AppText
                variant="bodySmall"
                weight={isCurrent ? "bold" : "medium"}
                style={styles.flexible}
              >
                {ladderRow}
              </AppText>
              <AppText
                variant="bodySmall"
                tone="secondary"
                style={{
                  fontFamily: theme.fonts.numeric.medium,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {formatCountdown(ladderOffsets[rowStage] ?? 0)}
              </AppText>
            </View>
          );
        })}
      </ListCard>

      <Button
        variant="link"
        label={copy.walkIn.tryOther}
        onPress={onTryOtherPress}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: 20 },
  subtitle: { marginTop: -12 },
  ring: { alignItems: "center", paddingVertical: 6 },
  text: { gap: 8 },
  ladder: { paddingHorizontal: 16, paddingVertical: 6 },
  ladderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  bottomBar: { flexDirection: "row", gap: 12 },
  flexible: { flex: 1 },
});
