// ForceUpdate · Update Gatepass (not designed; PRD section 21.3)
import { ResultScreen, useToast } from "@gatepass/mobile-ui";
import { Linking, Platform } from "react-native";
import { copy } from "../../../copy/en";
import { useAppVersionStore } from "../../../lib/appVersion";

/** Where the app is updated when the platform did not name a page. */
const STORE_URL = Platform.select({
  ios: "https://apps.apple.com/app/gatepass-tenant",
  default: "https://play.google.com/store/apps/details?id=ng.gatepass.tenant",
});

/**
 * Blocks the whole app when the platform no longer supports this build
 * (`GET /public/app-config` minimum version, or `426 APP_UPDATE_REQUIRED`
 * on any call). There is no way past it: "Update" opens the store page.
 */
export function ForceUpdate() {
  const showToast = useToast();
  const updateUrl = useAppVersionStore((appVersion) => appVersion.updateUrl);

  return (
    <ResultScreen
      scheme="light"
      tone="check"
      iconName="download"
      heading={copy.foundation.forceUpdate.title}
      body={copy.foundation.forceUpdate.body}
      primaryAction={{
        label: copy.foundation.forceUpdate.update,
        onPress: () => {
          void Linking.openURL(updateUrl ?? STORE_URL).catch(() =>
            showToast(copy.foundation.forceUpdate.openFailed),
          );
        },
      }}
    />
  );
}
