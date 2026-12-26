// Not designed · Update Gatepass: the build is no longer supported
// (platform SYSTEM_DESIGN section 3, `426 APP_UPDATE_REQUIRED`).
import { ResultScreen, useToast } from "@gatepass/mobile-ui";
import { Linking, Platform } from "react-native";
import { useAppVersionStore } from "../../../shared/appVersion/appVersion";
import { copy } from "../../../shared/copy/en";

/** Where the app is updated when the platform did not name a page. */
const STORE_URL = Platform.select({
  ios: "https://apps.apple.com/app/gatepass-landlord",
  default: "https://play.google.com/store/apps/details?id=ng.gatepass.landlord",
});

/**
 * Blocks the whole app when the platform no longer supports this build
 * (`GET /public/app-config` minimum version, or `426 APP_UPDATE_REQUIRED`
 * on any call). There is no way past it: "Update" opens the store page.
 */
export function ForceUpdateScreen() {
  const showToast = useToast();
  const updateUrl = useAppVersionStore((appVersion) => appVersion.updateUrl);

  return (
    <ResultScreen
      scheme="light"
      tone="check"
      iconName="download"
      heading={copy.forceUpdate.title}
      body={copy.forceUpdate.body}
      primaryAction={{
        label: copy.forceUpdate.update,
        onPress: () => {
          void Linking.openURL(updateUrl ?? STORE_URL).catch(() =>
            showToast(copy.forceUpdate.openFailed),
          );
        },
      }}
    />
  );
}
