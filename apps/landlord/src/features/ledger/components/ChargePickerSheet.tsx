import { formatNaira } from "@gatepass/core";
import {
  BottomSheet,
  Icon,
  ListCard,
  ListRow,
  useTheme,
} from "@gatepass/mobile-ui";
import { ScrollView, StyleSheet } from "react-native";
import { copy } from "../../../shared/copy/en";
import type { OpenCharge } from "../model/recordPaymentForm";

interface ChargePickerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  /** The open charges of the chosen tenancy. */
  charges: readonly OpenCharge[];
  selectedChargeId: string | null;
  onSelect: (charge: OpenCharge) => void;
}

/**
 * The "For" picker of 130 (not designed, TICKETS LND-188): what the tenant
 * still owes, each with its balance. Choosing a row closes the sheet.
 */
export function ChargePickerSheet({
  isOpen,
  onClose,
  charges,
  selectedChargeId,
  onSelect,
}: ChargePickerSheetProps) {
  const theme = useTheme();
  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={copy.s130.chargeSheetTitle}
    >
      <ScrollView contentContainerStyle={styles.sheet}>
        <ListCard>
          {charges.map((charge) => (
            <ListRow
              key={charge.chargeId}
              title={charge.label}
              subtitle={copy.s130.chargeBalance(
                formatNaira(charge.balanceKobo),
              )}
              trailing={
                charge.chargeId === selectedChargeId ? (
                  <Icon
                    name="check"
                    size={theme.sizes.icon - 4}
                    color={theme.colors.accent}
                  />
                ) : undefined
              }
              onPress={() => {
                onSelect(charge);
                onClose();
              }}
            />
          ))}
        </ListCard>
      </ScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: { paddingBottom: 8 },
});
