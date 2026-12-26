import { formatNaira } from "@gatepass/core";
import { AppText, Banner } from "@gatepass/mobile-ui";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import {
  usePendingPayment,
  usePendingPowerPurchase,
} from "../../../state/moneyState";

/**
 * "Payment in progress" on Home and Bills: a payment (or an electricity
 * token) that was started and has not settled, also after the app was
 * closed. A tap reopens the screen that is waiting for it. Nothing when
 * no payment is under way.
 */
export function PendingPaymentBanner() {
  const navigation = useTenantNavigation();
  const pendingPayment = usePendingPayment();
  const pendingPowerPurchase = usePendingPowerPurchase();
  const bannerCopy = copy.payments.pendingBanner;

  if (pendingPayment !== null && pendingPayment.method !== "WALLET") {
    const amountText = formatNaira(pendingPayment.totalKobo);
    const { intentId } = pendingPayment;
    const isUssd = pendingPayment.method === "USSD";
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() =>
          navigation.navigate(isUssd ? "UssdPending" : "TransferPending", {
            intentId,
          })
        }
      >
        <Banner tone="check" icon="clock">
          <AppText variant="bodySmall" weight="semiBold">
            {bannerCopy.title}
          </AppText>
          <AppText variant="bodySmall" tone="secondary">
            {isUssd
              ? bannerCopy.ussd(amountText)
              : bannerCopy.transfer(amountText)}
          </AppText>
        </Banner>
      </Pressable>
    );
  }

  if (pendingPowerPurchase !== null) {
    const { purchaseId } = pendingPowerPurchase;
    return (
      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate("PowerPurchase", { purchaseId })}
      >
        <Banner tone="check" icon="bolt">
          <AppText variant="bodySmall" weight="semiBold">
            {bannerCopy.title}
          </AppText>
          <AppText variant="bodySmall" tone="secondary">
            {bannerCopy.power}
          </AppText>
        </Banner>
      </Pressable>
    );
  }

  return null;
}
