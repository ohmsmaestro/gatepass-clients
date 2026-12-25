// 139 · Caretaker invited (CaretakerAdded.dc.html)
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";
import { grantedPermissionsLabel } from "../model/caretakers";

/**
 * Entered with `replace` after the caretaker invite was sent; there is no
 * way back to the form. It renders from the invite answer alone: the
 * chosen properties, what the caretaker can do and what no caretaker can.
 * "Back to account" leaves the flow for 137.
 */
export function CaretakerInvitedScreen() {
  const route = useLandlordRoute<"CaretakerInvited">();
  const destinations = useLandlordDestinations();
  useLockedSuccessScreen();

  return (
    <ResultScreen
      iconName="person"
      // Optional chaining: in design preview the route can be opened bare.
      heading={copy.s139.heading(route.params?.firstName ?? "")}
      body={copy.s139.body}
      summaryRows={[
        {
          label: copy.s139.properties,
          value: (route.params?.propertyNames ?? []).join(", "),
        },
        {
          label: copy.s139.can,
          value: grantedPermissionsLabel(route.params?.permissions ?? []),
        },
        { label: copy.s139.cannot, value: copy.s139.cannotValue },
      ]}
      primaryAction={{
        label: copy.s139.backToAccount,
        onPress: destinations.leaveToAccount,
      }}
    />
  );
}
