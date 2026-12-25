// Not designed · SosIncoming: another gate's emergency alert, full screen
// and red, after the pattern of 93 (GRD-170, GRD-FR-065).
import { AppText, Button, Icon, Screen } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import { gateDesk } from "../../../data/repositories/gateDeskRepository";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import {
  dismissIncomingSos,
  markIncomingSosSeen,
  respondOnTheWay,
} from "../../../services/sos/sosService";

/**
 * Shown over any screen when another gate raises an emergency. Showing it
 * tells the platform the alert was seen; "On the way" tells the guard who
 * raised it; "Seen" closes the screen. Both are queued with no signal.
 * When the alert is cancelled or closed the screen says so and "Seen" is
 * the only action left.
 */
export function SosIncoming() {
  const navigation = useNavigation<GuardStackNavigation>();
  const incidentId =
    useRoute<GuardRouteProp<"SosIncoming">>().params?.incidentId;
  const alert = useLiveQuery(
    ["sos_alerts"],
    () => (incidentId === undefined ? null : gateDesk.sosAlert(incidentId)),
    [incidentId],
  );
  const [isOnTheWay, setIsOnTheWay] = useState(false);

  useEffect(() => {
    if (incidentId !== undefined) {
      void markIncomingSosSeen(incidentId);
    }
  }, [incidentId]);

  function dismiss() {
    if (incidentId !== undefined) {
      void dismissIncomingSos(incidentId);
    }
    navigation.goBack();
  }
  useHardwareBack(dismiss);

  if (alert === null || incidentId === undefined) {
    return (
      <Screen contentStyle={styles.content}>
        <Button label={copy.sosIncoming.seen} onPress={dismiss} />
      </Screen>
    );
  }

  const hasEnded = alert.state === "CANCELLED" || alert.state === "CLOSED";
  const endedText =
    alert.state === "CANCELLED"
      ? copy.sosIncoming.cancelled(alert.raisedByFirstName)
      : copy.sosIncoming.closedByEstate;

  async function handleOnTheWayPress() {
    if (incidentId === undefined || isOnTheWay) {
      return;
    }
    setIsOnTheWay(true);
    await respondOnTheWay(incidentId);
  }

  return (
    <Screen
      isScrollable={false}
      contentStyle={[
        styles.content,
        { backgroundColor: guardDarkColors.verdict.denyBackground },
      ]}
    >
      <View style={styles.hero} accessibilityRole="alert">
        <Icon name="bell" size={64} color={guardDarkColors.text.primary} />
        <AppText variant="largeTitle" align="center" accessibilityRole="header">
          {copy.sosIncoming.title(
            alert.gateName ?? copy.sosIncoming.anotherGate,
          )}
        </AppText>
        <AppText variant="bodyLarge" align="center">
          {hasEnded
            ? endedText
            : copy.sosIncoming.detail(
                copy.sos.types[alert.type],
                alert.raisedByFirstName,
              )}
        </AppText>
        {isOnTheWay && !hasEnded ? (
          <AppText align="center" accessibilityLiveRegion="polite">
            {copy.sosIncoming.onTheWaySent}
          </AppText>
        ) : null}
      </View>
      <View style={styles.actions}>
        {hasEnded || isOnTheWay ? null : (
          <Button
            label={copy.sosIncoming.onTheWay}
            onPress={() => void handleOnTheWayPress()}
            style={{ backgroundColor: guardDarkColors.text.primary }}
          />
        )}
        <Button
          variant="secondary"
          label={copy.sosIncoming.seen}
          onPress={dismiss}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingTop: 24, paddingBottom: 24, gap: 24 },
  hero: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
  actions: { gap: 10 },
});
