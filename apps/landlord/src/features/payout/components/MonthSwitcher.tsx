import { AppText, IconButton } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";

interface MonthSwitcherProps {
  /** "December 2026" */
  monthLabel: string;
  onPreviousPress: () => void;
  /** Leave out on the current month: there is no later month to show. */
  onNextPress?: () => void;
}

/**
 * Previous / next arrows beside the month name on 135 (not designed;
 * TICKETS LND-194).
 */
export function MonthSwitcher({
  monthLabel,
  onPreviousPress,
  onNextPress,
}: MonthSwitcherProps) {
  return (
    <View accessibilityLabel={copy.s135.monthSwitcher} style={styles.row}>
      <IconButton
        icon="chevronLeft"
        accessibilityLabel={copy.s135.previousMonth}
        onPress={onPreviousPress}
      />
      <AppText
        variant="bodyLarge"
        weight="semiBold"
        align="center"
        accessibilityLiveRegion="polite"
        style={styles.month}
      >
        {monthLabel}
      </AppText>
      <IconButton
        icon="chevronRight"
        accessibilityLabel={copy.s135.nextMonth}
        disabled={onNextPress === undefined}
        accessibilityState={{ disabled: onNextPress === undefined }}
        onPress={onNextPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  month: { flex: 1 },
});
