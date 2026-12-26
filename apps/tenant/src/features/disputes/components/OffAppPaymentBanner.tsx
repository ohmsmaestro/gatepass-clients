import { formatNaira } from "@gatepass/core";
import { Banner } from "@gatepass/mobile-ui";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useOffAppPaymentsAwaiting } from "../hooks/useOffAppPayments";

/**
 * Amber link banner for a payment the landlord recorded and the tenant
 * has not answered: "{name} recorded ₦900,000 · Confirm" opens 44. The
 * oldest record is shown first; the next one appears once it is answered.
 * Draws nothing for a household member, while loading and when the read
 * fails.
 */
export function OffAppPaymentBanner() {
  const navigation = useTenantNavigation();
  const offAppPayment = useOffAppPaymentsAwaiting().data?.[0];
  if (offAppPayment === undefined) {
    return null;
  }
  const message = copy.disputes.offAppBanner.message(
    offAppPayment.recordedByName,
    formatNaira(offAppPayment.amountKobo),
  );
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={message}
      onPress={() =>
        navigation.navigate("ConfirmCash", {
          offAppPaymentId: offAppPayment.id,
        })
      }
      style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
    >
      <Banner tone="check" icon="cash" message={message} />
    </Pressable>
  );
}
