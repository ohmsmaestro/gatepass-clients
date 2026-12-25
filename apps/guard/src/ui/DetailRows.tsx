import { AppText } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { StyleSheet, View } from "react-native";
import { ListCard } from "./ListCard";

export interface DetailRow {
  label: string;
  value: string;
}

interface DetailRowsProps {
  rows: readonly DetailRow[];
}

/** The label-and-value card of a result screen (87, 91, 85's context card). */
export function DetailRows({ rows }: DetailRowsProps) {
  return (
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
            style={styles.value}
          >
            {row.value}
          </AppText>
        </View>
      ))}
    </ListCard>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 16 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
  },
  value: { flex: 1 },
});
