// 86 · No answer (GuardNoAnswer.dc.html)
import { AppText, Button, Icon, Screen } from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { gateDesk } from "../../../data/repositories/gateDeskRepository";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import {
  keepWaitingForWalkIn,
  turnAwayWalkIn,
} from "../../../services/walkin/walkInService";
import { Eyebrow } from "../../../ui/Eyebrow";
import { IconRow } from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";

/**
 * The resident did not answer the request or the call. The guard can try
 * someone else in the house who may approve visitors, call the estate
 * office, keep the visitor waiting while the request stays open, or turn
 * the visitor away. Works with no signal: the calls fall back to the voice
 * bridge and the dialler, and the turn-away is queued.
 */
export function GuardNoAnswer() {
  const navigation = useNavigation<GuardStackNavigation>();
  const walkInId = useRoute<GuardRouteProp<"GuardNoAnswer">>().params?.walkInId;
  const [isTurningAway, setIsTurningAway] = useState(false);
  const [isAskingAgain, setIsAskingAgain] = useState(false);
  const [walkIn] = useState(() =>
    walkInId === undefined ? null : gateDesk.walkIn(walkInId),
  );
  const [unit] = useState(() =>
    walkIn?.unitId == null ? null : gateDesk.household(walkIn.unitId),
  );
  const [rules] = useState(() => gateDesk.visitorRules());

  function goBackToRequest(shownWalkInId = walkInId) {
    if (shownWalkInId === undefined) {
      navigation.popToTop();
    } else {
      navigation.replace("GuardWalkIn", { walkInId: shownWalkInId });
    }
  }
  useHardwareBack(() => goBackToRequest());

  if (walkIn === null || walkInId === undefined) {
    return null;
  }

  const unitLabel = walkIn.unitLabel ?? unit?.label ?? "";
  const hostFirstName = walkIn.hostFirstName ?? copy.pass.host;
  // The first approver is the resident who was just asked.
  const otherApprovers = (unit?.approvers ?? []).slice(1);
  const household = [...otherApprovers, ...(unit?.others ?? [])];
  const callContext = {
    unitId: walkIn.unitId ?? undefined,
    unitLabel,
    walkInId,
    visitorName: walkIn.visitorName,
    reasonText: copy.calling.reasonNoPass,
  };

  async function handleWaitPress() {
    if (isAskingAgain || walkInId === undefined) {
      return;
    }
    setIsAskingAgain(true);
    goBackToRequest(await keepWaitingForWalkIn(walkInId));
  }

  async function handleTurnAwayPress() {
    if (isTurningAway || walkInId === undefined) {
      return;
    }
    setIsTurningAway(true);
    const summary = await turnAwayWalkIn({ walkInId, reason: "NO_ANSWER" });
    setIsTurningAway(false);
    if (summary !== null) {
      navigation.replace("GuardWalkInDeclined", { summary });
    }
  }

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button
          variant="secondary"
          label={copy.noAnswer.turnAway}
          isLoading={isTurningAway}
          onPress={() => void handleTurnAwayPress()}
        />
      }
    >
      <ScreenHeader
        backLabel={copy.common.back}
        onBackPress={() => goBackToRequest()}
        title={copy.noAnswer.title(unitLabel)}
      />
      <AppText tone="secondary">{copy.noAnswer.body(hostFirstName)}</AppText>

      <View style={styles.group}>
        <Eyebrow>{copy.noAnswer.household}</Eyebrow>
        <ListCard>
          {household.length === 0 ? (
            <IconRow
              tone="grey"
              icon={
                <Icon
                  name="people"
                  size={20}
                  color={guardDarkColors.text.secondary}
                />
              }
              title={copy.noAnswer.nobodyElse}
            />
          ) : (
            household.map((member, memberPosition) => {
              const canCall = member.canApprove && member.ref !== null;
              return (
                <IconRow
                  key={`${member.firstName}-${memberPosition}`}
                  tone={canCall ? "green" : "grey"}
                  icon={
                    <Icon
                      name="call"
                      size={20}
                      color={
                        canCall
                          ? guardDarkColors.brand.green
                          : guardDarkColors.text.tertiary
                      }
                    />
                  }
                  title={member.displayName}
                  subtitle={
                    member.canApprove
                      ? copy.noAnswer.canApprove(member.relationship)
                      : copy.noAnswer.cannotApprove(member.relationship)
                  }
                  hasDivider={memberPosition > 0}
                  {...(canCall
                    ? {
                        onPress: () =>
                          navigation.navigate("GuardCalling", {
                            ...callContext,
                            target: "HOUSEHOLD",
                            calleeName: member.displayName,
                            memberRef: member.ref ?? undefined,
                          }),
                      }
                    : {})}
                />
              );
            })
          )}
        </ListCard>
      </View>

      <View style={styles.group}>
        <Eyebrow>{copy.noAnswer.stillNobody}</Eyebrow>
        <ListCard>
          <IconRow
            tone="green"
            icon={
              <Icon name="call" size={20} color={guardDarkColors.brand.green} />
            }
            title={copy.noAnswer.callOffice}
            subtitle={
              [rules.officePhone, rules.officeHoursLabel]
                .filter(Boolean)
                .join(" · ") || undefined
            }
            onPress={() =>
              navigation.navigate("GuardCalling", {
                ...callContext,
                target: "ESTATE_OFFICE",
              })
            }
          />
          <IconRow
            tone="amber"
            icon={
              <Icon
                name="clock"
                size={20}
                color={guardDarkColors.warning.foreground}
              />
            }
            title={copy.noAnswer.askToWait}
            subtitle={copy.noAnswer.askToWaitDetail}
            hasDivider
            onPress={() => void handleWaitPress()}
          />
        </ListCard>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 24 },
  group: { gap: 10 },
});
