// 91 · Incident sent (IncidentSent.dc.html)
import { formatTime } from "@gatepass/core";
import { AppText, Button, Icon, Screen } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { useDeviceStore } from "../../../state/deviceStore";
import { DetailRows } from "../../../ui/DetailRows";

const RING_DIAMETER = 132;
const CORE_DIAMETER = 92;

/**
 * The report's receipt. With a case number it was delivered: "Incident
 * sent". Without one it is saved on the phone and waits for signal:
 * "Incident saved", and the case row says the number comes after upload.
 */
export function IncidentSent() {
  const navigation = useNavigation<GuardStackNavigation>();
  const summary = useRoute<GuardRouteProp<"IncidentSent">>().params?.summary;
  const gate = useDeviceStore((device) => device.gate);

  function goToGate() {
    navigation.popToTop();
  }
  useHardwareBack(goToGate);

  if (summary === undefined) {
    return null;
  }
  const isSent = summary.reference !== null;

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button label={copy.incidentSent.backToGate} onPress={goToGate} />
      }
    >
      <View style={styles.hero}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.ring,
            { backgroundColor: guardDarkColors.warning.backgroundAlternate },
          ]}
        >
          <View
            style={[
              styles.core,
              { backgroundColor: guardDarkColors.warning.background },
            ]}
          >
            <Icon
              name="warning"
              size={44}
              color={guardDarkColors.warning.foreground}
            />
          </View>
        </View>
        <AppText variant="largeTitle" align="center" accessibilityRole="header">
          {isSent ? copy.incidentSent.title : copy.incidentSent.savedTitle}
        </AppText>
        <AppText tone="secondary" align="center">
          {isSent ? copy.incidentSent.body : copy.incidentSent.savedBody}
        </AppText>
      </View>
      <DetailRows
        rows={[
          {
            label: copy.incidentSent.caseLabel,
            value: summary.reference ?? copy.incidentSent.caseWaiting,
          },
          {
            label: copy.incidentSent.type,
            value: copy.incident.types[summary.type],
          },
          {
            label: copy.incidentSent.time,
            value: copy.incidentSent.timeValue(
              formatTime(summary.reportedAtMilliseconds),
              gate?.name ?? "",
            ),
          },
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24, paddingTop: 40, paddingBottom: 24 },
  hero: { alignItems: "center", gap: 12 },
  ring: {
    width: RING_DIAMETER,
    height: RING_DIAMETER,
    borderRadius: RING_DIAMETER / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  core: {
    width: CORE_DIAMETER,
    height: CORE_DIAMETER,
    borderRadius: CORE_DIAMETER / 2,
    alignItems: "center",
    justifyContent: "center",
  },
});
