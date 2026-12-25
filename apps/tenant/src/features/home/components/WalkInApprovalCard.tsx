import { formatCountdown } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  RingProgress,
  useTheme,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { useWalkInAnswer } from "../../gate/hooks/useWalkInRequest";
import {
  type WalkInOutcome,
  ANSWERED_ROW_MILLISECONDS,
  announcedSeconds,
  countdownRingFraction,
} from "../../gate/model/walkInState";
import {
  outcomeRowMessage,
  walkInPurposeWords,
} from "../../gate/model/walkInWords";
import type { WalkInRequest } from "../model/homeView";

interface WalkInApprovalCardProps {
  walkInRequest: WalkInRequest;
  /** The card body opens the request (27). */
  onOpenPress: () => void;
  /**
   * Home no longer lists the request (`useHeldWalkInRequest`): if it was
   * not answered on this card, someone else answered it.
   */
  hasLeftHome?: boolean;
}

/**
 * Keeps Home's walk-in request for a minute after the platform stops
 * listing it, so the card can show its status row ("Chinedu was let in ·
 * Gate 1 notified") before it goes. Returns `null` when there is nothing
 * to show.
 */
export function useHeldWalkInRequest(
  activeWalkIn: WalkInRequest | null | undefined,
): { walkInRequest: WalkInRequest; hasLeftHome: boolean } | null {
  const [heldRequest, setHeldRequest] = useState<WalkInRequest | null>(
    activeWalkIn ?? null,
  );
  if (activeWalkIn && activeWalkIn !== heldRequest) {
    setHeldRequest(activeWalkIn);
  }
  const hasLeftHome = !activeWalkIn && heldRequest !== null;
  useEffect(() => {
    if (!hasLeftHome) {
      return undefined;
    }
    const timer = setTimeout(
      () => setHeldRequest(null),
      ANSWERED_ROW_MILLISECONDS,
    );
    return () => clearTimeout(timer);
  }, [hasLeftHome]);
  const walkInRequest = activeWalkIn ?? heldRequest;
  return walkInRequest ? { walkInRequest, hasLeftHome } : null;
}

/**
 * Walk-in approval card of Home (16): countdown ring, who is at the gate,
 * "Decline" and "Let in". After the answer the card becomes a status row
 * for 60 seconds, then goes. Never optimistic: the row appears only when
 * the platform has answered. The decision logic is the gate feature's,
 * shared with the request view (27).
 */
export function WalkInApprovalCard({
  walkInRequest,
  onOpenPress,
  hasLeftHome = false,
}: WalkInApprovalCardProps) {
  const theme = useTheme();
  const walkInAnswer = useWalkInAnswer(walkInRequest);
  const { phase, secondsUntilCall, pendingDecision, failedDecision } =
    walkInAnswer;
  const outcome: WalkInOutcome | null =
    walkInAnswer.outcome ?? (hasLeftHome ? { kind: "alreadyAnswered" } : null);
  const [isRowDismissed, setRowDismissed] = useState(false);
  const isSettled = outcome !== null;

  // The status row stays for a minute, then the card is removed.
  useEffect(() => {
    if (!isSettled) {
      return undefined;
    }
    const timer = setTimeout(
      () => setRowDismissed(true),
      ANSWERED_ROW_MILLISECONDS,
    );
    return () => clearTimeout(timer);
  }, [isSettled]);

  if (outcome !== null) {
    if (isRowDismissed) {
      return null;
    }
    return (
      <Banner
        tone={
          outcome.kind === "allowed"
            ? "allow"
            : outcome.kind === "ended"
              ? "check"
              : "neutral"
        }
        icon={outcome.kind === "ended" ? "clock" : "check"}
        announce="status"
        message={outcomeRowMessage(outcome, walkInRequest)}
      />
    );
  }

  const isCounting = phase === "counting";
  const countdownText = isCounting
    ? formatCountdown(secondsUntilCall)
    : phase === "householdCalling"
      ? copy.home.walkIn.callingHousehold
      : copy.home.walkIn.callingYou;
  const isSending = pendingDecision !== null;

  return (
    <View
      accessibilityLabel={copy.home.walkIn.cardLabel}
      style={[
        styles.card,
        {
          borderRadius: theme.radii.card,
          borderColor: theme.colors.status.check.border,
          backgroundColor: theme.colors.surface,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={copy.home.walkIn.openRequestLabel(
          walkInRequest.visitorName,
        )}
        onPress={onOpenPress}
        style={styles.body}
      >
        <RingProgress
          fraction={isCounting ? countdownRingFraction(secondsUntilCall) : 0}
          tone="check"
          accessibilityLabel={
            isCounting
              ? copy.home.walkIn.countdownLabel(
                  formatCountdown(announcedSeconds(secondsUntilCall)),
                )
              : countdownText
          }
        >
          {isCounting ? (
            <AppText
              style={{
                fontFamily: theme.fonts.numeric.bold,
                fontSize: theme.fontSizes.label,
                fontVariant: ["tabular-nums"],
              }}
            >
              {countdownText}
            </AppText>
          ) : null}
        </RingProgress>
        <View style={styles.words}>
          <AppText variant="meta" tone="check" weight="bold">
            {isCounting
              ? copy.home.walkIn.gateLine(walkInRequest.gate)
              : countdownText}
          </AppText>
          <AppText variant="bodyLarge" weight="bold">
            {copy.home.walkIn.title(walkInRequest.visitorName)}
          </AppText>
          <AppText variant="bodySmall" tone="secondary">
            {copy.home.walkIn.detail(
              walkInPurposeWords(walkInRequest),
              walkInRequest.guardFirstName,
            )}
          </AppText>
        </View>
      </Pressable>
      {failedDecision !== null ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => walkInAnswer.decide(failedDecision)}
        >
          <AppText variant="bodySmall" tone="deny" accessibilityRole="alert">
            {copy.home.walkIn.sendFailed}
          </AppText>
        </Pressable>
      ) : null}
      <View style={styles.actions}>
        <View style={styles.action}>
          <Button
            label={copy.home.walkIn.decline}
            variant="secondary"
            dimension="medium"
            disabled={isSending}
            isLoading={pendingDecision === "DECLINE"}
            onPress={() => walkInAnswer.decide("DECLINE")}
          />
        </View>
        <View style={styles.action}>
          <Button
            label={copy.home.walkIn.letIn}
            dimension="medium"
            disabled={isSending}
            isLoading={pendingDecision === "ALLOW"}
            onPress={() => walkInAnswer.decide("ALLOW")}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1.5, padding: 16, gap: 14 },
  body: { flexDirection: "row", alignItems: "center", gap: 14 },
  words: { flex: 1, gap: 2 },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1 },
});
