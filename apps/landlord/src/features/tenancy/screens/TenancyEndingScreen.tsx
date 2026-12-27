// 125 · Tenancy ending (TenancyEnded.dc.html)
import {
  formatDate,
  formatDayAndMonthWithOtherYear,
  formatNaira,
} from "@gatepass/core";
import { useLockedSuccessScreen } from "@gatepass/mobile-shell";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";

/**
 * Entered with `replace` after the tenancy is set to end; there is no way
 * back to 124. The tenancy is scheduled to end, not ended: the refund waits
 * for the tenant to agree to the deductions.
 */
export function TenancyEndingScreen() {
  useLockedSuccessScreen();
  const route = useLandlordRoute<"TenancyEnding">();
  const destinations = useLandlordDestinations();
  // Optional chaining: in design preview the route can be opened bare.
  const ending = route.params;
  const firstName = ending?.firstName ?? "";
  // "14 Jan 2027" when the day is not in this year: the heading must not
  // read as a day of the year that is ending.
  const moveOutDayAndMonth = ending
    ? formatDayAndMonthWithOtherYear(ending.moveOutOn)
    : "";
  const refundText = formatNaira(ending?.refundKobo ?? 0);
  const body = ending?.hasDeductions
    ? copy.s125.bodyWithDeductions(firstName, refundText)
    : (ending?.depositKobo ?? 0) > 0
      ? copy.s125.bodyWithoutDeductions(firstName, refundText)
      : copy.s125.bodyWithoutDeposit(firstName);
  const propertyId = ending?.propertyId;

  return (
    <ResultScreen
      iconName="document"
      heading={copy.s125.heading(moveOutDayAndMonth)}
      body={body}
      summaryRows={
        ending
          ? [
              { label: copy.s125.moveOut, value: formatDate(ending.moveOutOn) },
              {
                label: copy.s125.depositRefund,
                value: refundText,
                isNumeric: true,
              },
              {
                label: copy.s125.gateAccess,
                value: ending.stopAccessOnMoveOut
                  ? copy.s125.gateAccessEnds(moveOutDayAndMonth)
                  : copy.s125.gateAccessUnchanged,
              },
            ]
          : undefined
      }
      primaryAction={{
        label:
          propertyId !== undefined && ending?.propertyName
            ? copy.s125.backToProperty(ending.propertyName)
            : copy.s125.backToProperties,
        onPress: () => {
          if (propertyId !== undefined) {
            destinations.leaveToPropertyDetail({ propertyId });
          } else {
            destinations.leaveToProperties();
          }
        },
      }}
    />
  );
}
