// 120 · Tenant invited (TenantInvited.dc.html)
import { formatDayAndDate } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";

/**
 * Entered with `replace` after the invite was sent; there is no way back to
 * the form. It renders from the invite response alone. "See invites" opens
 * 121 in its place; "Back to {Property}" leaves the flow for 115.
 */
export function TenantInvitedScreen() {
  useLockedSuccessScreen();
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"TenantInvited">();
  const destinations = useLandlordDestinations();
  // Optional chaining: in design preview the route can be opened bare.
  const propertyId = route.params?.propertyId;
  const propertyName = route.params?.propertyName;
  const unitName = route.params?.unitName ?? "";
  const expiresAt = route.params?.expiresAt;

  return (
    <ResultScreen
      iconName="people"
      heading={copy.s120.heading(route.params?.firstName ?? "")}
      body={copy.s120.body}
      summaryRows={[
        {
          label: copy.s120.unit,
          value: propertyName
            ? copy.s120.unitValue(unitName, propertyName)
            : unitName,
        },
        { label: copy.s120.inviteCode, value: route.params?.inviteCode ?? "" },
        {
          label: copy.s120.expires,
          value: expiresAt ? formatDayAndDate(expiresAt) : "",
        },
      ]}
      primaryAction={{
        label: copy.s120.seeInvites,
        onPress: () => navigation.replace("TenantInvites"),
      }}
      secondaryAction={
        propertyId && propertyName
          ? {
              label: copy.s120.backToProperty(propertyName),
              onPress: () => destinations.leaveToPropertyDetail({ propertyId }),
            }
          : {
              label: copy.s120.backToProperties,
              onPress: destinations.leaveToProperties,
            }
      }
    />
  );
}
