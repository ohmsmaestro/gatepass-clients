import { AppText, ListRow, useTheme } from "@gatepass/mobile-ui";
import { StyleSheet, Text } from "react-native";
import type { SettlementRowModel } from "../model/settlements";
import { IconTile } from "./IconTile";

interface SettlementRowProps {
  settlement: SettlementRowModel;
}

/**
 * One payout of "Recent payouts" on 135: what it was for, the day, the
 * signed amount and the status in its colour. The row is not tappable.
 */
export function SettlementRow({ settlement }: SettlementRowProps) {
  const theme = useTheme();
  return (
    <ListRow
      leading={<IconTile icon={settlement.icon} tone={settlement.tone} />}
      title={settlement.title}
      // A batched title ("Payout · 3 payments · 2 units") runs to a
      // second line on a narrow phone and is not cut.
      titleNumberOfLines={2}
      subtitle={settlement.dateText}
      trailing={
        <>
          <Text
            style={[
              styles.amount,
              {
                color: theme.colors.textPrimary,
                fontFamily: theme.fonts.numeric.semiBold,
                fontSize: theme.fontSizes.body,
              },
            ]}
          >
            {settlement.amountText}
          </Text>
          <AppText
            variant="meta"
            weight="semiBold"
            tone={settlement.tone === "neutral" ? "secondary" : settlement.tone}
            align="right"
            style={styles.status}
          >
            {settlement.statusLabel}
          </AppText>
        </>
      }
    />
  );
}

const styles = StyleSheet.create({
  amount: { fontVariant: ["tabular-nums"] },
  status: { maxWidth: 132 },
});
