// 93 · Alert sent (GuardSOSSent.dc.html)
import {
  AppText,
  Button,
  Icon,
  Screen,
  StatusPill,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { askToConfirm } from "../../../app/navigation/sheets";
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import type { SosRecipient } from "../../../data/repositories/gateDesk";
import { gateDesk } from "../../../data/repositories/gateDeskRepository";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import {
  acknowledgeSosEnded,
  cancelSos,
  refreshSos,
} from "../../../services/sos/sosService";
import { openDialler } from "../../../services/telephony/dial";
import { useRealtimeStore } from "../../../state/realtimeStore";
import { BadgeCircle } from "../../../ui/BadgeCircle";
import { IconRow } from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";

const BADGE_DIAMETER = 96;
const POLL_MILLISECONDS = 5_000;
const POLL_WITH_REALTIME_MILLISECONDS = 15_000;
const EMERGENCY_NUMBER = "112";

function recipientStatus(recipient: SosRecipient): string {
  if (!recipient.seen) {
    return recipient.delivered
      ? copy.sosSent.delivered
      : copy.sosSent.notDelivered;
  }
  if (recipient.note) {
    return `${copy.sosSent.seen} · ${recipient.note}`;
  }
  return recipient.response === "ON_THE_WAY"
    ? copy.sosSent.seenOnTheWay
    : recipient.response === "ARRIVED"
      ? copy.sosSent.seenArrived
      : copy.sosSent.seen;
}

/**
 * What became of the alert this phone raised, live from `sos.updated` and
 * a poll. Before the first receipt it says "Sending your alert…"; when
 * the alert cannot be sent it says "Couldn’t send. Call now." with the two
 * calls, while the phone keeps trying. The guard ends it with "I’m safe
 * now · cancel alert" (after a confirmation); the estate closing it also
 * returns to 74. There is no way back: the hardware button does nothing.
 */
export function GuardSOSSent() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const route = useRoute<GuardRouteProp<"GuardSOSSent">>();
  const showToast = useToast();
  const isRealtimeConnected = useRealtimeStore((store) => store.isConnected);
  const [alertId] = useState(
    () => route.params?.alertId ?? gateDesk.activeSosAlert()?.id ?? null,
  );
  const alert = useLiveQuery(
    ["sos_alerts"],
    () => (alertId === null ? null : gateDesk.sosAlert(alertId)),
    [alertId],
  );
  const [officePhone] = useState(() => gateDesk.visitorRules().officePhone);
  const hasLeft = useRef(false);
  useHardwareBack();

  useEffect(() => {
    if (alertId === null) {
      return;
    }
    const timer = setInterval(
      () => void refreshSos(alertId),
      isRealtimeConnected ? POLL_WITH_REALTIME_MILLISECONDS : POLL_MILLISECONDS,
    );
    return () => clearInterval(timer);
  }, [alertId, isRealtimeConnected]);

  const state = alert?.state ?? null;
  useEffect(() => {
    if (hasLeft.current || (alert !== null && state !== "CLOSED")) {
      return;
    }
    // The estate closed the alert, or there is no alert to show.
    hasLeft.current = true;
    if (state === "CLOSED") {
      showToast(copy.sosSent.closedByEstate);
    }
    navigation.popToTop();
    // Runs when the alert's state changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, alert === null]);

  if (alert === null || alertId === null) {
    return null;
  }

  async function handleCancelPress() {
    const isSafe = await askToConfirm(navigation, {
      title: copy.sosSent.cancelQuestion,
      body: copy.sosSent.cancelBody,
      confirmLabel: copy.sosSent.cancelConfirm,
      cancelLabel: copy.confirm.keep,
    });
    if (!isSafe || alertId === null) {
      return;
    }
    hasLeft.current = true;
    await cancelSos(alertId);
    await acknowledgeSosEnded(alertId);
    navigation.popToTop();
  }

  const reachedCount = alert.recipients.filter(
    (recipient) => recipient.delivered || recipient.seen,
  ).length;
  const securityLead = alert.recipients.find((recipient) =>
    recipient.role.toLowerCase().includes("security lead"),
  );
  const hasFailed = alert.state === "FAILED";
  const isBySms = alert.state === "SENT_SMS";
  const title = hasFailed
    ? copy.sosSent.failedTitle
    : isBySms
      ? copy.sosSent.smsTitle
      : copy.sosSent.title;
  const body = hasFailed
    ? copy.sosSent.failedBody
    : isBySms
      ? copy.sosSent.smsBody
      : alert.state === "SENDING" || reachedCount === 0
        ? copy.sosSent.sending
        : copy.sosSent.body(reachedCount);

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <View style={styles.actions}>
          {hasFailed || isBySms ? (
            <>
              {officePhone === null ? null : (
                <Button
                  label={copy.sosSent.callOffice}
                  onPress={() => void openDialler(officePhone)}
                />
              )}
              <Button
                variant="secondary"
                label={copy.sosSent.call112}
                onPress={() => void openDialler(EMERGENCY_NUMBER)}
              />
            </>
          ) : (
            <Button
              label={copy.sosSent.callSecurityLead}
              leadingIcon={
                <Icon
                  name="call"
                  size={theme.sizes.iconSmall}
                  color={guardDarkColors.text.onBrand}
                />
              }
              onPress={() =>
                navigation.navigate("GuardCalling", {
                  target: "SECURITY_LEAD",
                  ...(securityLead ? { calleeName: securityLead.name } : {}),
                  ...(alert.incidentId === null
                    ? {}
                    : { incidentId: alert.incidentId }),
                  reasonText: copy.calling.reasonEmergency,
                })
              }
              style={{ backgroundColor: guardDarkColors.text.primary }}
            />
          )}
          <Button
            variant="link"
            label={copy.sosSent.cancel}
            onPress={() => void handleCancelPress()}
          />
        </View>
      }
    >
      <View style={styles.hero}>
        <BadgeCircle diameter={BADGE_DIAMETER} tone="red">
          <Icon
            name={hasFailed ? "warning" : "bell"}
            size={44}
            color={guardDarkColors.danger.foreground}
          />
        </BadgeCircle>
        <AppText variant="largeTitle" align="center" accessibilityRole="header">
          {title}
        </AppText>
        <AppText
          tone="secondary"
          align="center"
          accessibilityLiveRegion="polite"
        >
          {body}
        </AppText>
      </View>

      {alert.recipients.length > 0 ? (
        <ListCard>
          {alert.recipients.map((recipient, recipientPosition) => (
            <IconRow
              key={`${recipient.name}-${recipientPosition}`}
              tone={recipient.seen ? "green" : "amber"}
              icon={
                <Icon
                  name={recipient.seen ? "check" : "clock"}
                  size={20}
                  color={
                    recipient.seen
                      ? guardDarkColors.brand.green
                      : guardDarkColors.warning.foreground
                  }
                />
              }
              title={copy.sosSent.recipient(recipient.name, recipient.role)}
              subtitle={recipientStatus(recipient)}
              trailing={
                recipient.seen ? (
                  <StatusPill tone="allow" label={copy.sosSent.seen} />
                ) : undefined
              }
              hasDivider={recipientPosition > 0}
            />
          ))}
        </ListCard>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24, paddingTop: 40, paddingBottom: 24 },
  hero: { alignItems: "center", gap: 12 },
  actions: { gap: 8 },
});
