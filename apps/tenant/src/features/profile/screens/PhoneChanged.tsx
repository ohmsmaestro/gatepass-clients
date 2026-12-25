// 56 · Phone number changed (PhoneChanged.dc.html)
import { formatPhone } from "@gatepass/core";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useTenantContext } from "../../../lib/access";

/**
 * Result after the phone number was changed: the new number is the one to
 * sign in with from now on. The swipe and the Android back button are off.
 */
export function PhoneChanged() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"PhoneChanged">();
  const tenantContext = useTenantContext();
  const newPhone = route.params?.newPhone ?? "";

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, []);

  return (
    <ResultScreen
      iconName="phone"
      heading={copy.security.phoneChanged.heading}
      body={copy.security.phoneChanged.body(
        formatPhone(newPhone),
        tenantContext?.estateName ?? "",
      )}
      primaryAction={{
        label: copy.security.phoneChanged.backToSettings,
        onPress: () => navigation.popTo("Settings"),
      }}
    />
  );
}
