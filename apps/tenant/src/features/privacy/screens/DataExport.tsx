// 61 · Data export requested (DataExport.dc.html)
import { formatDate } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import { ResultScreen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { BackHandler } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useDataExport } from "../hooks/useRequestDataExport";

/**
 * Result after "Prepare my data". The link goes to WhatsApp, and to email
 * when the account has one. When the platform already holds a finished
 * export, the words say it is ready instead. The swipe and the Android
 * back button are off; "Back to privacy" returns to 60 (TEN-206).
 */
export function DataExport() {
  const navigation = useTenantNavigation();
  const hasEmail = useSessionStore(
    (session) => (session.user?.email ?? "").length > 0,
  );
  // A failed read is ignored: the designed words stand.
  const dataExport = useDataExport().data;
  const isReady = dataExport?.status === "READY";

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, []);

  const readyBody = dataExport?.expiresAt
    ? copy.privacy.dataExport.readyBody(formatDate(dataExport.expiresAt))
    : copy.privacy.dataExport.readyBodyNoDate;

  return (
    <ResultScreen
      iconName="document"
      heading={
        isReady
          ? copy.privacy.dataExport.readyHeading
          : copy.privacy.dataExport.heading
      }
      body={
        isReady
          ? readyBody
          : hasEmail
            ? copy.privacy.dataExport.body
            : copy.privacy.dataExport.bodyNoEmail
      }
      summaryRows={[
        {
          label: copy.privacy.dataExport.includesLabel,
          value: copy.privacy.dataExport.includesValue,
        },
        {
          label: copy.privacy.dataExport.formatLabel,
          value: copy.privacy.dataExport.formatValue,
        },
      ]}
      primaryAction={{
        label: copy.privacy.dataExport.backToPrivacy,
        onPress: () => navigation.popTo("Privacy"),
      }}
    />
  );
}
