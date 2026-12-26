// 85 · Calling resident (GuardCalling.dc.html)
import { firstNameOf, formatCountdown } from "@gatepass/core";
import {
  AppText,
  Button,
  Screen,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { gateDesk } from "../../../data/repositories/gateDeskRepository";
import type { VerdictReason } from "../../../domain/verifier/verifier";
import type { WalkInCallOutcome } from "../../../domain/walkin/walkInFlow";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { checkInVisitor, logDenial } from "../../../services/gate/gateService";
import {
  placeCall,
  recordCallOutcome,
} from "../../../services/telephony/callService";
import {
  admitWalkIn,
  createWalkInId,
  recordWalkInCallOutcome,
  saveWalkInDraft,
  turnAwayWalkIn,
} from "../../../services/walkin/walkInService";
import { useDeviceStore } from "../../../state/deviceStore";
import { DetailRows } from "../../../ui/DetailRows";
import { GuardAvatar } from "../../../ui/GuardAvatar";

const AVATAR_DIAMETER = 96;
const RING_DIAMETER = 168;
const PULSE_MILLISECONDS = 1_600;

/** A pass that has ended cannot be checked in as itself, whoever approves. */
const ENDED_REASONS: readonly VerdictReason[] = [
  "EXPIRED",
  "ENDED",
  "OUTSIDE_SCHEDULE",
];

type CallState =
  | { kind: "placing" }
  | { kind: "ringing"; callId: string | null; startedAt: number }
  | { kind: "unavailable" };

/** Rings that pulse outwards behind the avatar while the phone rings. */
function PulsingRings() {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const animation = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: PULSE_MILLISECONDS,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.ring,
        {
          borderColor: guardDarkColors.brand.green,
          opacity: pulse.interpolate({
            inputRange: [0, 1],
            outputRange: [0.5, 0],
          }),
          transform: [
            {
              scale: pulse.interpolate({
                inputRange: [0, 1],
                outputRange: [AVATAR_DIAMETER / RING_DIAMETER, 1],
              }),
            },
          ],
        },
      ]}
    />
  );
}

/**
 * A call from the gate phone. A resident is called through Gatepass with
 * the number hidden: the platform's masked number online, the estate's
 * voice bridge with no signal. The estate office and the security lead are
 * dialled with this phone. The guard records what was said:
 *
 * - "Approved" checks the visitor in and opens 83;
 * - "Resident said no" turns the visitor away and opens 87;
 * - "No answer" opens 86 for a walk-in, and otherwise goes back.
 *
 * The outcome of a call the platform knows is sent, or queued with no
 * signal. The office and security-lead variants only have "Done".
 */
export function GuardCalling() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const call = useRoute<GuardRouteProp<"GuardCalling">>().params ?? {
    target: "ESTATE_OFFICE" as const,
  };
  const gate = useDeviceStore((device) => device.gate);
  const estate = useDeviceStore((device) => device.estate);
  const [callState, setCallState] = useState<CallState>({ kind: "placing" });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const isResident = call.target === "PRIMARY" || call.target === "HOUSEHOLD";
  const pass = call.verification?.result.pass ?? null;
  const [unit] = useState(() =>
    call.unitId === undefined ? null : gateDesk.household(call.unitId),
  );
  const [walkIn] = useState(() =>
    call.walkInId === undefined ? null : gateDesk.walkIn(call.walkInId),
  );
  const calleeName =
    call.target === "ESTATE_OFFICE"
      ? copy.calling.officeName(estate?.name ?? "")
      : call.target === "SECURITY_LEAD"
        ? copy.calling.securityLead(call.calleeName ?? null)
        : (call.calleeName ?? unit?.residentsLabel ?? copy.pass.host);
  const unitLabel = call.unitLabel ?? unit?.label ?? null;
  // Who is tried after this person: the next approver of the household.
  const nextApprover =
    unit?.approvers.find(
      (approver) =>
        approver.ref !== null &&
        approver.ref !== call.memberRef &&
        (call.target === "HOUSEHOLD" || approver !== unit.approvers[0]),
    ) ?? null;

  const dial = useCallback(async () => {
    setCallState({ kind: "placing" });
    setMessage(null);
    const outcome = await placeCall({
      target: call.target,
      unitId: call.unitId ?? null,
      memberRef: call.memberRef ?? null,
      walkInRequestId: walkIn?.serverId ?? null,
      passId: pass?.id ?? null,
      incidentId: call.incidentId ?? null,
    });
    if (outcome.kind === "dialling") {
      setCallState({
        kind: "ringing",
        callId: outcome.callId,
        startedAt: performance.now(),
      });
    } else if (outcome.kind === "alreadyDecided") {
      // The request screen shows who answered.
      setMessage(copy.calling.alreadyDecided);
      setCallState({ kind: "unavailable" });
    } else {
      setCallState({ kind: "unavailable" });
    }
    // The call is described by the route, which does not change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void dial();
  }, [dial]);

  const ringingSince =
    callState.kind === "ringing" ? callState.startedAt : null;
  useEffect(() => {
    if (ringingSince === null) {
      return;
    }
    const timer = setInterval(
      () =>
        setElapsedSeconds(
          Math.floor((performance.now() - ringingSince) / 1_000),
        ),
      1_000,
    );
    return () => clearInterval(timer);
  }, [ringingSince]);

  function leave() {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate("GuardScan");
    }
  }
  useHardwareBack(leave);

  /** The walk-in the outcome belongs to; made from the pass when there is none. */
  async function walkInIdForOutcome(): Promise<string | null> {
    if (call.walkInId !== undefined) {
      return call.walkInId;
    }
    if (pass === null && call.unitId === undefined) {
      return null;
    }
    const walkInId = await createWalkInId();
    await saveWalkInDraft({
      id: walkInId,
      unit: unit ?? (pass === null ? null : gateDesk.household(pass.unitId)),
      visitorName: call.visitorName ?? pass?.guestName ?? "",
      purpose: pass?.type === "DELIVERY" ? "DELIVERY" : "VISITOR",
      idType: null,
      photoMediaId: null,
    });
    return walkInId;
  }

  async function handleOutcome(outcome: WalkInCallOutcome) {
    if (isBusy) {
      return;
    }
    setIsBusy(true);
    setMessage(null);
    const callId = callState.kind === "ringing" ? callState.callId : null;
    if (callId !== null) {
      await recordCallOutcome(callId, outcome, calleeName);
    }
    const deciderFirstName = firstNameOf(calleeName);
    const verification = call.verification;

    if (outcome === "NO_ANSWER") {
      if (call.walkInId !== undefined) {
        await recordWalkInCallOutcome(call.walkInId, outcome, null);
        navigation.replace("GuardNoAnswer", { walkInId: call.walkInId });
      } else {
        leave();
      }
      return;
    }

    if (outcome === "APPROVED") {
      // A pass that is still good is checked in as the pass it is.
      if (
        verification !== undefined &&
        call.walkInId === undefined &&
        verification.result.verdict !== "DENY" &&
        !ENDED_REASONS.includes(verification.result.reason)
      ) {
        const checkIn = await checkInVisitor({
          verification,
          plate: call.plate ?? null,
          isIdHeld: false,
          plateWatchlistEntryId: call.plateWatchlistEntryId ?? null,
        });
        if (checkIn.status === "checkedIn") {
          setIsBusy(false);
          navigation.replace("GuardCheckedIn", { summary: checkIn.summary });
          return;
        }
        if (checkIn.status === "alreadyCheckedIn") {
          setIsBusy(false);
          setMessage(copy.pass.alreadyCheckedIn);
          return;
        }
        // Not saved as the pass: the resident's word still lets them in.
      }
      // Otherwise the resident's word makes it an approved walk-in.
      const walkInId = await walkInIdForOutcome();
      if (walkInId === null) {
        leave();
        return;
      }
      await recordWalkInCallOutcome(walkInId, outcome, deciderFirstName);
      const admitted = await admitWalkIn({
        walkInId,
        plate: null,
        watchlistMatch: null,
      });
      setIsBusy(false);
      if (admitted.status === "checkedIn") {
        navigation.replace("GuardCheckedIn", { summary: admitted.summary });
      } else {
        setMessage(copy.walkIn.checkInFailed);
      }
      return;
    }

    // The resident said no.
    if (verification !== undefined && call.walkInId === undefined) {
      // A verdict screen's denial: logged with the pass, then the scanner.
      if (call.isDenialLogged !== true) {
        await logDenial(verification, "RESIDENT_DECLINED");
      }
      setIsBusy(false);
      navigation.popToTop();
      return;
    }
    const walkInId = await walkInIdForOutcome();
    const summary =
      walkInId === null
        ? null
        : await turnAwayWalkIn({
            walkInId,
            reason: "RESIDENT_DECLINED",
            callOutcome: "RESIDENT_SAID_NO",
          });
    setIsBusy(false);
    if (summary === null) {
      leave();
    } else {
      navigation.replace("GuardWalkInDeclined", { summary });
    }
  }

  const contextRows = [
    ...(call.visitorName
      ? [
          {
            label: copy.calling.about,
            value: copy.calling.aboutValue(call.visitorName, gate?.name ?? ""),
          },
        ]
      : []),
    ...(call.reasonText
      ? [{ label: copy.calling.reason, value: call.reasonText }]
      : []),
    ...(isResident
      ? [
          {
            label: copy.calling.ifNoAnswer,
            value:
              nextApprover === null
                ? copy.calling.nextOffice
                : copy.calling.nextMember(nextApprover.firstName),
          },
        ]
      : []),
  ];

  return (
    <Screen
      isScrollable={false}
      contentStyle={styles.content}
      footer={
        callState.kind === "unavailable" ? (
          <View style={styles.actions}>
            <Button label={copy.calling.tryAgain} onPress={() => void dial()} />
            {call.target === "ESTATE_OFFICE" ? null : (
              <Button
                variant="secondary"
                label={copy.calling.callOffice}
                onPress={() =>
                  navigation.replace("GuardCalling", {
                    ...call,
                    target: "ESTATE_OFFICE",
                  })
                }
              />
            )}
            <Button variant="text" label={copy.common.back} onPress={leave} />
          </View>
        ) : isResident ? (
          <View style={styles.actions}>
            <View style={styles.pair}>
              <View style={styles.flexible}>
                <Button
                  variant="secondary"
                  label={copy.calling.noAnswer}
                  disabled={isBusy || callState.kind === "placing"}
                  onPress={() => void handleOutcome("NO_ANSWER")}
                />
              </View>
              <View style={styles.flexible}>
                <Button
                  label={copy.calling.approved}
                  isLoading={isBusy}
                  disabled={callState.kind === "placing"}
                  onPress={() => void handleOutcome("APPROVED")}
                />
              </View>
            </View>
            <Button
              variant="text"
              label={copy.calling.saidNo}
              disabled={isBusy || callState.kind === "placing"}
              onPress={() => void handleOutcome("RESIDENT_SAID_NO")}
            />
          </View>
        ) : (
          <Button label={copy.calling.done} onPress={leave} />
        )
      }
    >
      <View style={styles.topRow}>
        <AppText variant="bodySmall" tone="secondary" style={styles.flexible}>
          {isResident ? copy.calling.through : copy.calling.throughDialler}
        </AppText>
        {callState.kind === "ringing" ? (
          <View
            style={[
              styles.timer,
              {
                borderRadius: theme.radii.pill,
                backgroundColor: guardDarkColors.warning.background,
              },
            ]}
          >
            <AppText
              variant="bodySmall"
              accessibilityLabel={formatCountdown(elapsedSeconds)}
              style={{
                fontFamily: theme.fonts.numeric.semiBold,
                fontVariant: ["tabular-nums"],
                color: guardDarkColors.warning.foreground,
              }}
            >
              {formatCountdown(elapsedSeconds)}
            </AppText>
          </View>
        ) : null}
      </View>

      <View style={styles.callee}>
        <View style={styles.avatarArea}>
          {callState.kind === "ringing" ? <PulsingRings /> : null}
          <GuardAvatar
            initials={initialsOf(call.calleeName ?? calleeName)}
            diameter={AVATAR_DIAMETER}
            tone={callState.kind === "unavailable" ? "grey" : "green"}
          />
        </View>
        <AppText variant="largeTitle" align="center" accessibilityRole="header">
          {calleeName}
        </AppText>
        <AppText
          tone={callState.kind === "unavailable" ? "check" : "secondary"}
          align="center"
          accessibilityLiveRegion="polite"
        >
          {callState.kind === "unavailable"
            ? (message ?? copy.calling.unavailable)
            : copy.calling.ringing(isResident ? unitLabel : null)}
        </AppText>
      </View>

      {contextRows.length > 0 ? <DetailRows rows={contextRows} /> : null}
      {message && callState.kind !== "unavailable" ? (
        <AppText variant="bodySmall" tone="check" align="center">
          {message}
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24, paddingBottom: 20 },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingTop: 12,
  },
  timer: { paddingHorizontal: 12, paddingVertical: 6 },
  callee: { alignItems: "center", gap: 8 },
  avatarArea: {
    width: RING_DIAMETER,
    height: RING_DIAMETER,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: RING_DIAMETER,
    height: RING_DIAMETER,
    borderRadius: RING_DIAMETER / 2,
    borderWidth: 2,
  },
  actions: { gap: 10 },
  pair: { flexDirection: "row", gap: 12 },
  flexible: { flex: 1 },
});
