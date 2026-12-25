import { AppText, Card, EmptyState, StatusPill, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import type { HistoryRow } from "../model/tenancyView";

interface ChangeHistoryTimelineProps {
  rows: readonly HistoryRow[];
}

const DOT_EDGE = 10;

/**
 * "Change history" of 31, newest first: a coloured dot, the date, what
 * changed and the chip that says how it ended.
 */
export function ChangeHistoryTimeline({ rows }: ChangeHistoryTimelineProps) {
  const theme = useTheme();
  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState
          variant="inline"
          icon="document"
          title={copy.tenancy.card.historyEmptyTitle}
          body={copy.tenancy.card.historyEmptyBody}
        />
      </Card>
    );
  }
  return (
    <Card>
      <View accessibilityLabel={copy.tenancy.card.historyLabel} style={styles.rows}>
        {rows.map((row) => (
          <View key={row.key} accessible style={styles.row}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor:
                    row.chip === null
                      ? theme.colors.status.neutral.border
                      : theme.colors.status[row.chip.tone].solid,
                },
              ]}
            />
            <View style={styles.words}>
              <AppText variant="meta" tone="secondary">
                {row.dateLabel}
              </AppText>
              <AppText variant="bodySmall" weight="bold">
                {row.title}
              </AppText>
              {row.chip ? (
                <View style={styles.chip}>
                  <StatusPill tone={row.chip.tone} label={row.chip.label} />
                </View>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 18 },
  row: { flexDirection: "row", gap: 12 },
  dot: {
    width: DOT_EDGE,
    height: DOT_EDGE,
    borderRadius: DOT_EDGE / 2,
    marginTop: 4,
  },
  words: { flex: 1, gap: 4 },
  chip: { alignSelf: "flex-start", marginTop: 2 },
});
