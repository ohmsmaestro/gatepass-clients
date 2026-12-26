import { AppText } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

interface LedgerMonthHeadingProps {
  /** "December 2026". */
  title: string;
  /** "+₦2,775,000"; `null` when the platform sent no total for the month. */
  netText: string | null;
}

/**
 * Heading above a month's entries with the month's net on the right
 * ("+₦2,775,000"). The net is the platform's (`months[]` of the ledger
 * answer): the phone never adds money up, so a month without one shows
 * only its name.
 */
export function LedgerMonthHeading({
  title,
  netText,
}: LedgerMonthHeadingProps) {
  return (
    <View style={styles.heading}>
      <AppText
        variant="bodySmall"
        weight="bold"
        tone="label"
        accessibilityRole="header"
      >
        {title}
      </AppText>
      {netText !== null ? (
        <AppText
          variant="bodySmall"
          weight="bold"
          tone="secondary"
          accessibilityLabel={copy.s128.monthNet(netText)}
        >
          {netText}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingTop: 20,
    paddingBottom: 8,
    paddingHorizontal: 4,
  },
});
