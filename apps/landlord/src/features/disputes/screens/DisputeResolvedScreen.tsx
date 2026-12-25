// 132 · Dispute resolved (DisputeResolved.dc.html)
import { formatNaira } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";

/**
 * Entered with `replace` after the response was sent; there is no way back
 * to the form. It renders from the answered dispute alone: "Record
 * corrected" after a correction, "Sent to Gatepass support" after "I
 * disagree" (not designed, same template). "Back to ledger" leaves for 128.
 */
export function DisputeResolvedScreen() {
  useLockedSuccessScreen();
  const route = useLandlordRoute<"DisputeResolved">();
  const destinations = useLandlordDestinations();
  // Optional chaining: in design preview the route can be opened bare.
  const isCorrection =
    (route.params?.outcome ?? "CORRECT_RECORD") !== "DISAGREE";
  const amount = formatNaira(route.params?.amountKobo ?? 0);
  const tenantFirstName = route.params?.tenantFirstName ?? null;
  const caseRow = {
    label: copy.s132.caseLabel,
    value: route.params?.caseReference ?? "",
    isNumeric: true,
  };
  const backToLedger = {
    label: copy.s132.backToLedger,
    onPress: destinations.leaveToLedger,
  };

  if (isCorrection) {
    return (
      <ResultScreen
        iconName="check"
        heading={copy.s132.correctedHeading}
        body={
          tenantFirstName
            ? copy.s132.correctedBody(amount, tenantFirstName)
            : copy.s132.correctedBodyTenant(amount)
        }
        summaryRows={[
          caseRow,
          { label: copy.s132.newAmount, value: amount, isNumeric: true },
          { label: copy.s132.status, value: copy.s132.statusResolved },
        ]}
        primaryAction={backToLedger}
      />
    );
  }
  return (
    <ResultScreen
      iconName="shieldCheck"
      heading={copy.s132.disagreedHeading}
      body={copy.s132.disagreedBody}
      summaryRows={[
        caseRow,
        { label: copy.s132.yourRecord, value: amount, isNumeric: true },
        { label: copy.s132.status, value: copy.s132.statusWithSupport },
      ]}
      primaryAction={backToLedger}
    />
  );
}
