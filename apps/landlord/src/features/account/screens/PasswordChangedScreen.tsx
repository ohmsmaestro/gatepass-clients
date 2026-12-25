// 145 · Landlord password changed (LandlordPasswordChanged.dc.html)
import { formatDayDateAndTime } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";

/**
 * Entered with `replace` after the password changed; it renders from the
 * change answer alone. The row "Payouts resume" is shown only when the
 * change started a payout hold. "Back to settings" → 142; this phone stays
 * signed in.
 */
export function PasswordChangedScreen() {
  const route = useLandlordRoute<"PasswordChanged">();
  const destinations = useLandlordDestinations();
  useLockedSuccessScreen();
  // Optional chaining: in design preview the route can be opened bare.
  const payoutHoldUntil = route.params?.payoutHoldUntil;

  return (
    <ResultScreen
      iconName="lock"
      heading={copy.s145.heading}
      body={copy.s145.body}
      summaryRows={
        payoutHoldUntil
          ? [
              {
                label: copy.s145.payoutsResume,
                value: formatDayDateAndTime(payoutHoldUntil),
              },
            ]
          : undefined
      }
      primaryAction={{
        label: copy.s145.backToSettings,
        onPress: destinations.leaveToSettings,
      }}
    />
  );
}
