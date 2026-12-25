// 45 · Payment confirmed (CashConfirmed.dc.html)
import { formatDate, formatNaira } from "@gatepass/core";
import { type KeyValueRow, ResultScreen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useRentAfterConfirmation } from "../hooks/useOffAppPayments";
import { nextRentDue } from "../model/disputeView";

/**
 * Result after "Yes, I paid this" on 44: the payment is in the shared
 * ledger. The card shows what is still owed and, when rent is still to
 * come, the day the next part is due. The Android back button is off: the
 * answer is final, and "View ledger" is the way on.
 */
export function CashConfirmed() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"CashConfirmed">();
  const { amountKobo, method, balanceAfterKobo } = route.params;
  const confirmedCopy = copy.disputes.cashConfirmed;
  const rentDue = nextRentDue(useRentAfterConfirmation().data);

  useEffect(() => {
    navigation.setOptions({ gestureEnabled: false });
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, [navigation]);

  const summaryRows: KeyValueRow[] = [
    {
      label: rentDue
        ? confirmedCopy.balanceFor(rentDue.year)
        : confirmedCopy.balanceFallback,
      value: formatNaira(balanceAfterKobo),
      isNumeric: true,
    },
    // Nothing left to pay: there is no next instalment to name.
    ...(rentDue && balanceAfterKobo > 0
      ? [
          {
            label: confirmedCopy.nextInstalment,
            value: formatDate(rentDue.dueOn),
            isNumeric: true,
          },
        ]
      : []),
  ];

  return (
    <ResultScreen
      heading={confirmedCopy.heading}
      body={confirmedCopy.body(
        formatNaira(amountKobo),
        confirmedCopy.methods[method],
      )}
      summaryRows={summaryRows}
      primaryAction={{
        label: confirmedCopy.viewLedger,
        onPress: () => {
          navigation.popToTop();
          navigation.navigate("MainTabs", { screen: "Payments" });
        },
      }}
    />
  );
}
