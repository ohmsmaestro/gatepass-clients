// 110 · Payout account saved (PayoutAdded.dc.html)
import { maskAccountLastFour } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordRoute } from "../../../navigation/types";
import { useOnboardingProgress } from "../../../shared/bootstrap/onboardingProgress";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";
import { SCHEDULE_SUMMARIES, savedAccountSentence } from "../model/payoutForm";

/**
 * Entered with `replace` after the save; there is no way back to 109. Both
 * actions leave set-up: "Add your first property" opens 113 above the main
 * app, "Go to dashboard" opens the dashboard.
 */
export function PayoutSavedScreen() {
  useLockedSuccessScreen();
  const route = useLandlordRoute<"PayoutSaved">();
  const { goToDashboard, goToAddProperty } = useOnboardingProgress();
  // Optional chaining: in design preview the route can be opened bare.
  const schedule = route.params?.schedule ?? "NEXT_DAY";
  const maskedAccount = maskAccountLastFour(
    route.params?.bankName ?? "",
    route.params?.lastFourDigits ?? "",
  );

  return (
    <ResultScreen
      iconName="bank"
      heading={copy.s110.heading}
      body={savedAccountSentence(schedule, maskedAccount)}
      summaryRows={[
        { label: copy.s110.account, value: maskedAccount },
        { label: copy.s110.name, value: route.params?.accountName ?? "" },
        { label: copy.s110.schedule, value: SCHEDULE_SUMMARIES[schedule] },
      ]}
      primaryAction={{
        label: copy.s110.addFirstProperty,
        onPress: goToAddProperty,
      }}
      secondaryAction={{
        label: copy.s110.goToDashboard,
        onPress: goToDashboard,
      }}
    />
  );
}
