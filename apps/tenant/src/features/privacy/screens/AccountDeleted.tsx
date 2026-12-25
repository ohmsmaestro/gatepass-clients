// 63 · Account deleted (AccountDeleted.dc.html)
import { formatNaira } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useAccountDeletedStore } from "../../../state/accountDeleted";

/**
 * Result after the account is deleted, shown signed out. The refund
 * sentence appears only when a wallet balance is being refunded. No way
 * back: "Back to start" drops the result, which returns the root
 * navigator to the sign-in screens (TEN-208).
 */
export function AccountDeleted() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"AccountDeleted">();
  const result = useAccountDeletedStore((accountDeleted) => accountDeleted.result);
  const dismissResult = useAccountDeletedStore(
    (accountDeleted) => accountDeleted.dismiss,
  );

  const walletRefundKobo =
    result?.walletRefundKobo ?? route.params?.walletRefundKobo ?? 0;
  const refundAccountLabel =
    result?.refundAccountLabel ?? route.params?.refundAccountLabel;

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, []);

  function goBackToStart() {
    if (result !== null) {
      // The root navigator drops this screen and shows the sign-in flow.
      dismissResult();
      return;
    }
    // Opened by route only (design preview).
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  }

  return (
    <ResultScreen
      scheme="light"
      heading={copy.privacy.accountDeleted.heading}
      body={
        walletRefundKobo > 0
          ? refundAccountLabel
            ? copy.privacy.accountDeleted.bodyWithRefund(
                formatNaira(walletRefundKobo),
                refundAccountLabel,
              )
            : copy.privacy.accountDeleted.bodyWithRefundNoAccount(
                formatNaira(walletRefundKobo),
              )
          : copy.privacy.accountDeleted.body
      }
      primaryAction={{
        label: copy.privacy.accountDeleted.backToStart,
        onPress: goBackToStart,
      }}
    />
  );
}
