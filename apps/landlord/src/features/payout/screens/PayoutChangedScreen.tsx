// 134 · Payout account updated (PayoutChanged.dc.html)
import { formatDayDateAndTime } from "@gatepass/core";
import { type KeyValueRow, ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";

/**
 * Shown after the payout account was replaced; it restates the 24-hour
 * hold. It renders from the save response alone and has no way back.
 * "Done" leaves to the dashboard (111), where the hold banner is showing.
 */
export function PayoutChangedScreen() {
  const route = useLandlordRoute<"PayoutChanged">();
  const destinations = useLandlordDestinations();
  useLockedSuccessScreen();
  // Optional chaining: in design preview the route can be opened bare.
  const bankName = route.params?.bankName ?? "";
  const payoutsResumeAt = route.params?.payoutsResumeAt;

  const summaryRows: KeyValueRow[] = [
    {
      label: copy.s134.account,
      value: copy.s134.accountValue(
        bankName,
        route.params?.lastFourDigits ?? "",
      ),
      isNumeric: true,
    },
    { label: copy.s134.name, value: route.params?.accountName ?? "" },
  ];
  if (payoutsResumeAt) {
    summaryRows.push({
      label: copy.s134.payoutsResume,
      value: formatDayDateAndTime(payoutsResumeAt),
    });
  }

  return (
    <ResultScreen
      iconName="bank"
      heading={copy.s134.heading}
      body={
        payoutsResumeAt
          ? copy.s134.body(bankName)
          : copy.s134.bodyNoHold(bankName)
      }
      summaryRows={summaryRows}
      primaryAction={{
        label: copy.s134.done,
        onPress: destinations.leaveToDashboard,
      }}
    />
  );
}
