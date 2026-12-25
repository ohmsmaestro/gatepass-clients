import { AppText } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";

interface LedgerMonthHeadingProps {
  /** "December 2026". */
  title: string;
}

/**
 * Heading above a month's entries. The design also draws the month's net
 * ("+₦2,775,000"); the contract does not carry it and the phone never adds
 * money up, so only the month is shown.
 */
export function LedgerMonthHeading({ title }: LedgerMonthHeadingProps) {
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
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingTop: 20, paddingBottom: 8, paddingHorizontal: 4 },
});
