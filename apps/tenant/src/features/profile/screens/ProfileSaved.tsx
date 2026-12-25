// 51 · Details saved (ProfileSaved.dc.html)
import { ResultScreen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";

/**
 * Result after personal details were saved. The swipe and the Android back
 * button are off; "Back to settings" returns to the settings index.
 */
export function ProfileSaved() {
  const navigation = useTenantNavigation();

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, []);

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
