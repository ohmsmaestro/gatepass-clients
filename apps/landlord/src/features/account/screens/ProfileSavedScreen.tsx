// 141 · Landlord profile saved (LandlordProfileSaved.dc.html)
import { ResultScreen } from "@gatepass/mobile-ui";
import { useLandlordDestinations } from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import { useLockedSuccessScreen } from "../../../shared/states/useLockedSuccessScreen";

/**
 * Entered with `replace` after a profile save that changed the email;
 * there is no way back to the form. The body says where statements go
 * now, or that none are sent once the email was removed. "Back to
 * account" leaves for 137, which shows the new values.
 */
export function ProfileSavedScreen() {
  const route = useLandlordRoute<"ProfileSaved">();
  const destinations = useLandlordDestinations();
  useLockedSuccessScreen();

  return (
    <ResultScreen
      iconName="person"
      heading={copy.s141.heading}
      body={
        route.params?.emailRemoved ? copy.s141.bodyEmailRemoved : copy.s141.body
      }
      primaryAction={{
        label: copy.s141.backToAccount,
        onPress: destinations.leaveToAccount,
      }}
    />
  );
}
