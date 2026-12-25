import { StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { type AppTextTone, AppText } from "./AppText";
import { Card } from "./Card";

export interface KeyValueRow {
  label: string;
  value: string;
  /** Draws the value in Space Grotesk: money, codes, account numbers. */
  isNumeric?: boolean;
  /** Colours the value: green "Successful", amber "Pending · retrying", red "Failed · not charged". */
  valueTone?: AppTextTone;
}

interface KeyValueRowsProps {
  rows: readonly KeyValueRow[];
}

/** Label / value rows with hairline dividers, for use inside a card. */
export function KeyValueRows({ rows }: KeyValueRowsProps) {
  const theme = useTheme();
  return (
    <View>
      {rows.map((row, rowPosition) => (
        <View
          key={row.label}
          accessible
          accessibilityLabel={`${row.label}: ${row.value}`}
          style={[
            styles.row,
            rowPosition > 0
              ? { borderTopWidth: 1, borderTopColor: theme.colors.hairline }
              : null,
          ]}
        >
          <AppText variant="bodySmall" tone="secondary">
            {row.label}
          </AppText>
          <AppText
            variant="bodySmall"
            weight="semiBold"
            tone={row.valueTone}
            align="right"
            style={[
              styles.value,
              row.isNumeric
                ? {
                    fontFamily: theme.fonts.numeric.semiBold,
                    fontVariant: ["tabular-nums"],
                  }
                : null,
            ]}
          >
            {row.value}
          </AppText>
        </View>
      ))}
    </View>
  );
}

/** White summary card of label / value rows (result screens, tenancy terms). */
export function KeyValueCard({ rows }: KeyValueRowsProps) {
  return (
    <Card style={styles.card}>
      <KeyValueRows rows={rows} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    paddingVertical: 12,
  },
  value: { flex: 1 },
});
