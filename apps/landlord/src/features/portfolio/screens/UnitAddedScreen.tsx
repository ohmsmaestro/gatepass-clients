// 117 · Unit added (UnitAdded.dc.html)
import { formatRent } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";

/**
 * Entered with `replace` after the save; there is no way back to 116.
 * Rendered from the route's parameters alone. The invite opens with this
 * unit preselected; a unit saved as "Occupied" offers to invite the tenant
 * who already lives there.
 */
export function UnitAddedScreen() {
  useLockedSuccessScreen();
  const route = useLandlordRoute<"UnitAdded">();
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  // Optional chaining: in design preview the route can be opened bare.
  const unitId = route.params?.unitId;
  const propertyId = route.params?.propertyId;
  const propertyName = route.params?.propertyName;
  const unitName = route.params?.unitName ?? "";
  const unitSummary = [
    unitName,
    copy.labels.bedrooms(route.params?.bedrooms ?? 0),
    copy.s117.furnishing[route.params?.furnishing ?? "UNFURNISHED"],
  ].join(" · ");

  return (
    <ResultScreen
      iconName="building"
      heading={copy.s117.heading(unitName)}
      body={copy.s117.body}
      summaryRows={[
        { label: copy.s117.unit, value: unitSummary },
        {
          label: copy.s117.rent,
          value: formatRent(
            route.params?.rentKobo ?? 0,
            route.params?.rentFrequency ?? "YEARLY",
            "slash",
          ),
          isNumeric: true,
        },
        {
          label: copy.s117.instalments,
          value: route.params?.instalmentsAllowed
            ? copy.s117.instalmentsUpTo(route.params.instalmentCount)
            : copy.s117.instalmentsNotAllowed,
        },
      ]}
      primaryAction={{
        label: route.params?.isOccupied
          ? copy.s117.inviteCurrentTenant
          : copy.s117.inviteTenant,
        // Replaces this screen, so back from the invite form leaves the flow.
        onPress: () =>
          navigation.replace("InviteTenant", unitId ? { unitId } : undefined),
      }}
      secondaryAction={{
        label: propertyName
          ? copy.s117.backToProperty(propertyName)
          : copy.s117.backToProperties,
        onPress: () =>
          propertyId
            ? destinations.leaveToPropertyDetail({ propertyId })
            : destinations.leaveToProperties(),
      }}
    />
  );
}
