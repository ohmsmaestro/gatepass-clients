// 87 · Visitor turned away (GuardWalkInDeclined.dc.html)
import { firstNameOf, formatTime } from "@gatepass/core";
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
import { BadgeCircle } from "../../../ui/BadgeCircle";
import { DetailRows } from "../../../ui/DetailRows";

const BADGE_DIAMETER = 96;

/**
 * The record of a walk-in visitor who was not let in. It was already saved
 * (and queued, with no signal) before this screen opened. The sentence and
 * the "Decided" row follow the reason, because the screen is also reached
 * after no answer and from a watchlist match.
 */
export function GuardWalkInDeclined() {
  const navigation = useNavigation<GuardStackNavigation>();
  const summary =
    useRoute<GuardRouteProp<"GuardWalkInDeclined">>().params?.summary;

  function goToScanner() {
    navigation.popToTop();
  }
  useHardwareBack(goToScanner);

  if (summary === undefined) {
    return null;
  }

  const visitorFirstName = firstNameOf(summary.visitorName);
  const decidedTime = formatTime(summary.decidedAtMilliseconds);
  const body =
    summary.denyReason === "RESIDENT_DECLINED"
      ? copy.walkInDeclined.bodyDeclined(summary.unitLabel, visitorFirstName)
      : summary.denyReason === "NO_ANSWER"
        ? copy.walkInDeclined.bodyNoAnswer(summary.unitLabel, visitorFirstName)
        : copy.walkInDeclined.bodyOther(visitorFirstName);
  const decided =
    summary.denyReason === "RESIDENT_DECLINED"
      ? copy.walkInDeclined.decidedDeclined(decidedTime)
      : summary.denyReason === "NO_ANSWER"
        ? copy.walkInDeclined.decidedNoAnswer(decidedTime)
        : summary.denyReason === "WATCHLIST_STOP"
          ? copy.walkInDeclined.decidedWatchlist(decidedTime)
          : copy.walkInDeclined.decidedOther(decidedTime);

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <View style={styles.actions}>
          <Button
            label={copy.walkInDeclined.nextVisitor}
            onPress={goToScanner}
          />
          <Button
            variant="link"
            label={copy.walkInDeclined.reportProblem}
            onPress={() =>
              navigation.navigate("GuardIncident", {
                involved: copy.incident.involvedNoPass(
                  summary.visitorName,
                  summary.unitLabel,
                ),
              })
            }
          />
        </View>
      }
    >
      <View style={styles.hero}>
        <BadgeCircle diameter={BADGE_DIAMETER} tone="red">
          <Icon
            name="close"
            size={44}
            strokeWidth={2.5}
            color={guardDarkColors.danger.foreground}
          />
        </BadgeCircle>
        <AppText variant="largeTitle" align="center" accessibilityRole="header">
          {copy.walkInDeclined.title}
        </AppText>
        <AppText tone="secondary" align="center">
          {body}
        </AppText>
      </View>
      <DetailRows
        rows={[
          { label: copy.walkInDeclined.visitor, value: summary.visitorName },
          {
            label: copy.walkInDeclined.house,
            value: copy.walkInDeclined.houseValue(
              summary.unitLabel,
              summary.hostName,
            ),
          },
          { label: copy.walkInDeclined.decided, value: decided },
          ...(summary.hasPhoto
            ? [
                {
                  label: copy.walkInDeclined.photo,
                  value: copy.walkInDeclined.photoKept,
                },
              ]
            : []),
        ]}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24, paddingTop: 40, paddingBottom: 24 },
  hero: { alignItems: "center", gap: 12 },
  actions: { gap: 8 },
});
