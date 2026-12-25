import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { AppText } from "./AppText";
import { Card } from "./Card";

/** One event of a timeline. */
export interface TimelineEvent {
  key: string;
  /** "Settled to your bank". */
  title: string;
  /** "16 Dec, 10:02 am". */
  timeText: string;
  /** Optional second line, e.g. "GTBank •••• 4821". */
  detail?: string;
  /** Green dot once it has happened; grey otherwise. */
  isDone: boolean;
}

interface TimelineProps {
  /** In the order to draw them, usually newest first. */
  events: readonly TimelineEvent[];
  /** Names the list for screen readers, e.g. "Timeline". */
  accessibilityLabel: string;
}

const DOT_EDGE = 10;

/**
 * White card of dated events, each with a coloured dot: what happened to a
 * payment (129) or a case.
 */
export function Timeline({ events, accessibilityLabel }: TimelineProps) {
  const theme = useTheme();
  return (
    <Card isPadded={false}>
      <View accessibilityLabel={accessibilityLabel}>
        {events.map((timelineEvent, eventPosition) => (
          <View
            key={timelineEvent.key}
            accessible
            accessibilityLabel={[
              timelineEvent.title,
              timelineEvent.detail,
              timelineEvent.timeText,
            ]
              .filter(Boolean)
              .join(", ")}
            style={[
              styles.event,
              { paddingHorizontal: theme.spacing.cardPadding },
              eventPosition > 0
                ? { borderTopWidth: 1, borderTopColor: theme.colors.hairline }
                : null,
            ]}
          >
            <View
              style={[
                styles.dot,
                {
                  borderRadius: theme.radii.pill,
                  backgroundColor: timelineEvent.isDone
                    ? theme.colors.status.allow.solid
                    : theme.colors.textPlaceholder,
                },
              ]}
            />
            <View style={styles.text}>
              <AppText variant="bodySmall" weight="semiBold">
                {timelineEvent.title}
              </AppText>
              {timelineEvent.detail ? (
                <AppText variant="meta" tone="secondary">
                  {timelineEvent.detail}
                </AppText>
              ) : null}
              <AppText variant="meta" tone="secondary">
                {timelineEvent.timeText}
              </AppText>
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  event: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 13,
  },
  dot: { width: DOT_EDGE, height: DOT_EDGE, marginTop: 5 },
  text: { flex: 1, gap: 2 },
});
