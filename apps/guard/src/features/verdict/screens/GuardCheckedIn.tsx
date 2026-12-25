// 83 · Checked in (GuardCheckedIn.dc.html)
import { firstNameOf, formatTime } from "@gatepass/core";
import { AppText, Button, Icon, Screen } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import type { CheckedInSummary } from "../../../services/gate/gateService";
import { useDeviceStore } from "../../../state/deviceStore";
import { useGuardSessionStore } from "../../../state/guardSessionStore";
import { BadgeCircle } from "../../../ui/BadgeCircle";
import { ListCard } from "../../../ui/ListCard";

const BADGE_DIAMETER = 96;
const RING_STEP = 28;

function titleOf(summary: CheckedInSummary): string {
  if (summary.category === "EVENT_GUEST") {
    return copy.checkedIn.titlePeople(summary.partySize);
  }
  if (summary.category === "DELIVERY") {
    return copy.checkedIn.title(summary.visitorName);
  }
  return copy.checkedIn.title(firstNameOf(summary.visitorName));
}

function bodyOf(summary: CheckedInSummary): string {
  if (summary.category === "DELIVERY") {
    return copy.checkedIn.bodyDelivery(
      summary.deliveryLimitMinutes,
      summary.isIdHeld,
    );
  }
  if (summary.category === "EVENT_GUEST" && summary.event !== null) {
    return copy.checkedIn.bodyEvent(
      summary.event.admitted,
      summary.event.limit,
      summary.event.name ?? copy.event.defaultName,
    );
  }
  if (
    summary.category === "WALK_IN" &&
    summary.allowedUntilMilliseconds !== undefined
  ) {
    return copy.checkedIn.bodyWalkIn(
      formatTime(summary.allowedUntilMilliseconds),
    );
  }
  const hostFirstName = firstNameOf(summary.hostName);
  return summary.wasOffline
    ? copy.checkedIn.bodyOffline(hostFirstName)
    : copy.checkedIn.body(hostFirstName);
}

/**
 * The confirmation after a check-in from 76, 78, 79 or 80. It is shown
 * only after the entry has been saved on the phone; hardware back goes to
 * the scanner, never back to the verdict.
 */
export function GuardCheckedIn() {
  const navigation = useNavigation<GuardStackNavigation>();
  const route = useRoute<GuardRouteProp<"GuardCheckedIn">>();
  const summary = route.params?.summary ?? null;
  const gate = useDeviceStore((device) => device.gate);
  const session = useGuardSessionStore((store) => store.session);

  function goToScanner() {
    if (navigation.canGoBack()) {
      navigation.popToTop();
    } else {
      navigation.navigate("GuardScan");
    }
  }
  useHardwareBack(goToScanner);

  useEffect(() => {
    if (summary === null) {
      navigation.navigate("GuardScan");
    }
  }, [summary, navigation]);

  if (summary === null) {
    return null;
  }
  const rows = [
    {
      label: copy.checkedIn.gate,
      value: copy.checkedIn.gateValue(
        gate?.name ?? "",
        formatTime(summary.checkedInAtMilliseconds),
      ),
    },
    {
      label: copy.checkedIn.host,
      value: copy.checkedIn.hostValue(summary.unitLabel, summary.hostName),
    },
    ...(summary.plate === null
      ? []
      : [{ label: copy.checkedIn.plate, value: summary.plate }]),
    ...(session === null
      ? []
      : [
          {
            label: copy.checkedIn.guard,
            value: copy.checkedIn.guardValue(
              session.guardFirstName,
              session.guardLastName,
            ),
          },
        ]),
  ];

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <View style={styles.footer}>
          <Button label={copy.pass.nextVisitor} onPress={goToScanner} />
          <Button
            variant="text"
            label={copy.checkedIn.seeOnSite}
            onPress={() => navigation.replace("GuardOnSite")}
          />
        </View>
      }
    >
      <View style={styles.hero}>
        <View style={styles.rings}>
          {[2, 1].map((ringNumber) => (
            <View
              key={ringNumber}
              style={[
                styles.ring,
                {
                  width: BADGE_DIAMETER + ringNumber * RING_STEP,
                  height: BADGE_DIAMETER + ringNumber * RING_STEP,
                  borderRadius: BADGE_DIAMETER,
                  borderColor: guardDarkColors.brand.greenTint,
                },
              ]}
            />
          ))}
          <BadgeCircle diameter={BADGE_DIAMETER} tone="green" isAnimated>
            <Icon
              name="check"
              size={44}
              strokeWidth={3}
              color={guardDarkColors.text.onBrand}
            />
          </BadgeCircle>
        </View>
        <AppText variant="flowHeading" align="center" accessibilityRole="header">
          {titleOf(summary)}
        </AppText>
        <AppText tone="secondary" align="center">
          {bodyOf(summary)}
        </AppText>
      </View>
      <ListCard style={styles.card}>
        {rows.map((row, rowPosition) => (
          <View
            key={row.label}
            style={[
              styles.row,
              rowPosition > 0
                ? {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: guardDarkColors.border.subtle,
                  }
                : null,
            ]}
          >
            <AppText variant="bodySmall" tone="secondary">
              {row.label}
            </AppText>
            <AppText
              variant="bodySmall"
              weight="semiBold"
              align="right"
              style={styles.rowValue}
            >
              {row.value}
            </AppText>
          </View>
        ))}
      </ListCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 32, paddingBottom: 24, gap: 24 },
  hero: { alignItems: "center", gap: 12 },
  rings: {
    width: BADGE_DIAMETER + 2 * RING_STEP,
    height: BADGE_DIAMETER + 2 * RING_STEP,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  ring: { position: "absolute", borderWidth: 2 },
  card: { paddingHorizontal: 16 },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
  },
  rowValue: { flex: 1 },
  footer: { gap: 4 },
});
