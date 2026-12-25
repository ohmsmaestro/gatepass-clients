// 99 · Shift ended (GuardShiftEnded.dc.html)
import {
  formatDuration,
  formatTime,
  formatTimeRange,
  formatWeekday,
  lagosDayKey,
} from "@gatepass/core";
import { AppText, Button, Icon, Screen } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useRoute } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import type { GuardRouteProp } from "../../../app/navigation/routes";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { useGuardSessionStore } from "../../../state/guardSessionStore";
import { BadgeCircle } from "../../../ui/BadgeCircle";
import { ListCard } from "../../../ui/ListCard";

const BADGE_DIAMETER = 96;
const MILLISECONDS_PER_MINUTE = 60_000;
const MILLISECONDS_PER_DAY = 86_400_000;

/** "Today", "Tomorrow" or the weekday of a rostered start. */
function dayWord(startsAt: string, nowMilliseconds: number): string {
  const dayKey = lagosDayKey(startsAt);
  if (dayKey === lagosDayKey(nowMilliseconds)) {
    return copy.shiftLog.today;
  }
  if (dayKey === lagosDayKey(nowMilliseconds + MILLISECONDS_PER_DAY)) {
    return copy.shiftEnded.tomorrow;
  }
  return formatWeekday(startsAt);
}

/**
 * The last screen of a shift. The session is already closed on the phone;
 * there is no way back, and "Back to sign-in" returns to the guard list.
 */
export function GuardShiftEnded() {
  const route = useRoute<GuardRouteProp<"GuardShiftEnded">>();
  const summary = route.params?.summary ?? null;
  const setSession = useGuardSessionStore((store) => store.setSession);
  useHardwareBack();

  const rows =
    summary === null
      ? []
      : [
          {
            label: copy.shiftEnded.shift,
            value: copy.shiftEnded.shiftValue(
              formatTimeRange(
                summary.startedAtMilliseconds,
                summary.endedAtMilliseconds,
              ),
              formatDuration(
                Math.max(
                  1,
                  Math.round(
                    (summary.endedAtMilliseconds -
                      summary.startedAtMilliseconds) /
                      MILLISECONDS_PER_MINUTE,
                  ),
                ),
              ),
            ),
          },
          {
            label: copy.shiftEnded.entries,
            value: copy.shiftEnded.entriesValue(
              summary.totals.entries,
              summary.totals.exits,
            ),
          },
          {
            label: copy.shiftEnded.turnedAway,
            value: String(summary.totals.denied),
          },
          {
            label: copy.shiftEnded.nextShift,
            value:
              summary.nextShiftStartsAt === null
                ? copy.shiftEnded.notRostered
                : copy.shiftEnded.nextShiftValue(
                    dayWord(
                      summary.nextShiftStartsAt,
                      summary.endedAtMilliseconds,
                    ),
                    formatTime(summary.nextShiftStartsAt),
                  ),
          },
        ];

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button
          label={copy.shiftEnded.backToSignIn}
          onPress={() => setSession(null)}
        />
      }
    >
      <View style={styles.hero}>
        <BadgeCircle diameter={BADGE_DIAMETER} tone="green" isAnimated>
          <Icon
            name="check"
            size={44}
            strokeWidth={3}
            color={guardDarkColors.text.onBrand}
          />
        </BadgeCircle>
        <AppText variant="flowHeading" align="center" accessibilityRole="header">
          {copy.shiftEnded.title}
        </AppText>
        {summary !== null ? (
          <AppText tone="secondary" align="center">
            {copy.shiftEnded.body(
              summary.nextGuardFirstName,
              summary.hasNote,
              summary.visitorsInside,
              summary.isReportSent,
            )}
          </AppText>
        ) : null}
      </View>
      {rows.length > 0 ? (
        <ListCard style={styles.card}>
          {rows.map((row, rowPosition) => (
            <View
              key={row.label}
              style={[
                styles.row,
                rowPosition > 0
                  ? {
                      borderTopWidth: StyleSheet.hairlineWidth,
                      borderTopColor: guardDarkColors.border.subtle,
                    }
                  : null,
              ]}
            >
              <AppText variant="bodySmall" tone="secondary">
                {row.label}
              </AppText>
              <AppText
                variant="bodySmall"
                weight="semiBold"
                align="right"
                style={styles.rowValue}
              >
                {row.value}
              </AppText>
            </View>
          ))}
        </ListCard>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 48, paddingBottom: 24, gap: 24 },
  hero: { alignItems: "center", gap: 12 },
  card: { paddingHorizontal: 16 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
  },
  rowValue: { flex: 1 },
});
