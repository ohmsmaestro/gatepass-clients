import { AppText, Card, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import type { ComparisonRow } from "../model/tenancyView";

interface ComparisonTableProps {
  rows: readonly ComparisonRow[];
  /**
   * Column heads. Leave `now` out for the one-column table of an invite
   * ("TERM" / "TERMS").
   */
  columns: { term: string; now?: string; proposed: string };
}

/**
 * "TERM / NOW / PROPOSED" of 32: a changed term is struck through under
 * NOW and amber under PROPOSED. Each row is read as one sentence, so the
 * strike-through is never the only signal.
 */
export function ComparisonTable({ rows, columns }: ComparisonTableProps) {
  const theme = useTheme();
  const hasNowColumn = columns.now !== undefined;
  return (
    <Card isPadded={false}>
      <View accessibilityLabel={copy.tenancy.termsChange.tableLabel}>
        <View
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
          style={[styles.row, styles.headRow]}
        >
          <AppText variant="eyebrow" tone="secondary" style={styles.termCell}>
            {columns.term}
          </AppText>
          {hasNowColumn ? (
            <AppText variant="eyebrow" tone="secondary" style={styles.valueCell}>
              {columns.now}
            </AppText>
          ) : null}
          <AppText variant="eyebrow" tone="secondary" style={styles.valueCell}>
            {columns.proposed}
          </AppText>
        </View>
        {rows.map((row) => (
          <View
            key={row.key}
            accessible
            accessibilityLabel={
              row.isChanged && row.now !== undefined
                ? copy.tenancy.termsChange.changedFrom(
                    row.term,
                    row.now,
                    row.proposed,
                  )
                : hasNowColumn
                  ? copy.tenancy.termsChange.unchanged(row.term, row.proposed)
                  : `${row.term}: ${row.proposed}`
            }
            style={[
              styles.row,
              { borderTopWidth: 1, borderTopColor: theme.colors.hairline },
            ]}
          >
            <AppText variant="bodySmall" tone="secondary" style={styles.termCell}>
              {row.term}
            </AppText>
            {hasNowColumn ? (
              <AppText
                variant="bodySmall"
                tone={row.isChanged ? "placeholder" : "primary"}
                style={[
                  styles.valueCell,
                  styles.numeric,
                  row.isChanged ? styles.struck : null,
                ]}
              >
                {row.now}
              </AppText>
            ) : null}
            <AppText
              variant="bodySmall"
              weight={row.isChanged ? "bold" : "semiBold"}
              tone={row.isChanged ? "check" : "primary"}
              style={[styles.valueCell, styles.numeric]}
            >
              {row.proposed}
            </AppText>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 8,
  },
  headRow: { paddingVertical: 12 },
  termCell: { flex: 1 },
  valueCell: { flex: 1.2 },
  numeric: { fontVariant: ["tabular-nums"] },
  struck: { textDecorationLine: "line-through" },
});
