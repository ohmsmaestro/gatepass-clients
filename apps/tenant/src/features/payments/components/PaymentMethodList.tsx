import { Icon, RadioCardList, useTheme } from "@gatepass/mobile-ui";
import type { IconName } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import type { PaymentMethod } from "../../../state/moneyState";
import type { MethodCard } from "../model/checkoutView";

interface PaymentMethodListProps {
  methodCards: readonly MethodCard[];
  /** `undefined` while no method can be used. */
  value: PaymentMethod | undefined;
  onChangeValue: (method: PaymentMethod) => void;
  isDisabled?: boolean;
}

const METHOD_ICONS: Record<PaymentMethod, IconName> = {
  BANK_TRANSFER: "bank",
  USSD: "phone",
  WALLET: "card",
};

const ICON_TILE_EDGE = 40;

/**
 * The "Pay with" radio cards of 35 · Pay rent (PayRent.dc.html), also
 * drawn in the electricity method sheet: icon tile, name, sub-line and
 * radio; a method that cannot be used is dimmed and not selectable.
 */
export function PaymentMethodList({
  methodCards,
  value,
  onChangeValue,
  isDisabled = false,
}: PaymentMethodListProps) {
  const theme = useTheme();
  return (
    <RadioCardList
      accessibilityLabel={copy.payments.methods.listLabel}
      // No usable method: nothing is selected.
      value={value ?? ("" as PaymentMethod)}
      onChangeValue={onChangeValue}
      isDisabled={isDisabled}
      options={methodCards.map((card) => ({
        value: card.method,
        label: card.label,
        detail: card.detail,
        isDisabled: card.isDisabled,
        leading: (
          <View
            style={[
              styles.iconTile,
              {
                borderRadius: theme.radii.field,
                backgroundColor: theme.colors.surfaceAlternate,
              },
            ]}
          >
            <Icon
              name={METHOD_ICONS[card.method]}
              size={20}
              color={theme.colors.textPrimary}
            />
          </View>
        ),
      }))}
    />
  );
}

const styles = StyleSheet.create({
  iconTile: {
    width: ICON_TILE_EDGE,
    height: ICON_TILE_EDGE,
    alignItems: "center",
    justifyContent: "center",
  },
});
