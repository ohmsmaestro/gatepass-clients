// 51 · Details saved (ProfileSaved.dc.html)
import { useLockedSuccessScreen } from "@gatepass/mobile-shell";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";

/**
 * Result after personal details were saved. The swipe and the Android back
 * button are off; "Back to settings" returns to the settings index.
 */
export function ProfileSaved() {
  const navigation = useTenantNavigation();

  useLockedSuccessScreen();

  return (
    <ResultScreen
      iconName="person"
      heading={copy.profile.profileSaved.heading}
      body={copy.profile.profileSaved.body}
      primaryAction={{
        label: copy.profile.profileSaved.backToSettings,
        // Settings is below when the form was opened from it; from the Me
        // tab it is put in this screen's place.
        onPress: () => {
          const routeNames = navigation
            .getState()
            .routes.map((route) => route.name);
          if (routeNames.includes("Settings")) {
            navigation.popTo("Settings");
          } else {
            navigation.replace("Settings");
          }
        },
      }}
    />
  );
}
