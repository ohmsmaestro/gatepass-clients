// 114 · Property added (PropertyAdded.dc.html)
import { formatNaira } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";

/**
 * Entered with `replace` after the save; there is no way back to 113.
 * Rendered from the route's parameters alone. "Go to properties" opens the
 * new property (115), as the design links it.
 */
export function PropertyAddedScreen() {
  useLockedSuccessScreen();
  const route = useLandlordRoute<"PropertyAdded">();
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  // Optional chaining: in design preview the route can be opened bare.
  const propertyId = route.params?.propertyId;
  const unitCount = route.params?.unitCount ?? 0;
  const rentRollKobo = route.params?.rentRollKobo;
  const address = [route.params?.street, route.params?.areaLga]
    .filter(Boolean)
    .join(", ");

  return (
    <ResultScreen
      iconName="building"
      heading={copy.s114.heading(route.params?.name ?? "")}
      body={copy.s114.body(unitCount)}
      summaryRows={[
        { label: copy.s114.address, value: address },
        {
          label: copy.s114.units,
          value: copy.s114.unitsOfKind(
            unitCount,
            route.params?.type === "BLOCK_OF_FLATS",
          ),
        },
        rentRollKobo === undefined
          ? { label: copy.s114.rentRoll, value: copy.s114.rentRollNotSet }
          : {
              label: copy.s114.rentRoll,
              value: copy.s114.rentRollPerYear(formatNaira(rentRollKobo)),
              isNumeric: true,
            },
      ]}
      primaryAction={{
        label: copy.s114.inviteTenants,
        // Replaces this screen, so back from the invite form leaves the flow.
        onPress: () => navigation.replace("InviteTenant", undefined),
      }}
      secondaryAction={{
        label: copy.s114.goToProperties,
        onPress: () =>
          propertyId
            ? destinations.leaveToPropertyDetail({ propertyId })
            : destinations.leaveToProperties(),
      }}
    />
  );
}
