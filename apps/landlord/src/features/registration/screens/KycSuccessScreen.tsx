// 108 · Identity verified (KycSuccess.dc.html)
import { useLockedSuccessScreen } from "@gatepass/mobile-shell";
import { ResultScreen } from "@gatepass/mobile-ui";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { useOnboardingProgress } from "../../../shared/bootstrap/onboardingProgress";
import { useVerifiedIdentityStore } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import { analytics } from "../../../shared/analytics/analytics";

/**
 * Entered with `replace` after the identity check; there is no way back to
 * 107. Payout set-up is offered next but never forced: "Go to dashboard"
 * leaves set-up.
 */
export function KycSuccessScreen() {
  useLockedSuccessScreen();
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"KycSuccess">();
  const { goToDashboard } = useOnboardingProgress();
  const rememberedLegalName = useVerifiedIdentityStore(
    (identity) => identity.legalName,
  );
  const rememberedMethod = useVerifiedIdentityStore(
    (identity) => identity.method,
  );
  // Optional chaining: in design preview the route can be opened bare.
  const legalName = route.params?.legalName ?? rememberedLegalName ?? "";
  const method = route.params?.method ?? rememberedMethod ?? "BVN";

  return (
    <ResultScreen
      iconName="shieldCheck"
      heading={copy.s108.heading}
      body={method === "NIN" ? copy.s108.bodyNin : copy.s108.bodyBvn}
      summaryRows={[
        { label: copy.s108.name, value: legalName.toUpperCase() },
        {
          label: copy.s108.verifiedWith,
          value: method === "NIN" ? copy.s107.nin : copy.s107.bvn,
        },
        { label: copy.s108.status, value: copy.s108.readyToReceiveRent },
      ]}
      primaryAction={{
        label: copy.s108.addPayoutAccount,
        onPress: () => {
          analytics.track("lnd_kyc_success_next", { choice: "payout" });
          navigation.navigate("PayoutSetup");
        },
      }}
      secondaryAction={{
        label: copy.s108.goToDashboard,
        onPress: () => {
          analytics.track("lnd_kyc_success_next", { choice: "dashboard" });
          goToDashboard();
        },
      }}
    />
  );
}
