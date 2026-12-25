// 123 · Terms sent (TermsSent.dc.html)
import { formatDate, formatRent, parseDayKey } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";

/**
 * Entered with `replace` after the proposal is sent; there is no way back
 * to 122. "Back to {Unit}" returns to 118, which now shows the proposal.
 */
export function TermsSentScreen() {
  useLockedSuccessScreen();
  const route = useLandlordRoute<"TermsSent">();
  const destinations = useLandlordDestinations();
  // Optional chaining: in design preview the route can be opened bare.
  const proposal = route.params;
  const periodStart = proposal?.periodStart ?? "";
  const startYear = parseDayKey(periodStart)?.year;

  return (
    <ResultScreen
      iconName="document"
      heading={copy.s123.heading(proposal?.firstName ?? "")}
      body={copy.s123.body(startYear === undefined ? "" : String(startYear))}
      summaryRows={
        proposal
          ? [
              {
                label: copy.s123.newRent,
                value: formatRent(proposal.rentKobo, proposal.frequency),
                isNumeric: true,
              },
              { label: copy.s123.from, value: formatDate(periodStart) },
              {
                label: copy.s123.replyBy,
                value: formatDate(proposal.replyBy),
              },
            ]
          : undefined
      }
      primaryAction={{
        label: copy.s123.backToUnit(proposal?.unitName ?? ""),
        onPress: () => {
          if (proposal) {
            destinations.leaveToUnitDetail(proposal.unitId);
          } else {
            destinations.leaveToProperties();
          }
        },
      }}
    />
  );
}
