import { firstNameOf, formatCountdown } from "@gatepass/core";
import { useSubmissionKey } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  RingProgress,
  useCountdown,
  useTheme,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { toAppError } from "../../../lib/errors";
import { useWalkInDecision } from "../hooks/useHome";
import type { WalkInRequest } from "../model/homeView";

interface WalkInApprovalCardProps {
  walkInRequest: WalkInRequest;
  /** The card body opens the request (27). */
  onOpenPress: () => void;
}

type Outcome =
  | { kind: "allowed" }
  | { kind: "declined" }
  | { kind: "alreadyAnswered"; answeredBy?: string }
  | { kind: "expired" };

/** The request is open for about a minute before the phone call starts. */
const FALLBACK_WINDOW_SECONDS = 60;

function outcomeFromStatus(walkInRequest: WalkInRequest): Outcome | null {
  switch (walkInRequest.status) {
    case "APPROVED":
      return { kind: "allowed" };
    case "DECLINED":
      return { kind: "declined" };
    case "NO_ANSWER":
    case "TURNED_AWAY":
    case "CANCELLED":
      return { kind: "expired" };
    case "PENDING":
    case "CALLING":
    case "ESCALATED":
      return null;
  }
}

/**
 * Walk-in approval card of Home (16): countdown ring, who is at the gate,
 * "Decline" and "Let in". After the answer the card becomes a status row.
 * Never optimistic: the row appears only when the platform has answered.
 */
export function WalkInApprovalCard({
  walkInRequest,
  onOpenPress,
}: WalkInApprovalCardProps) {
  const theme = useTheme();
  const decisionMutation = useWalkInDecision();
  const { keyFor } = useSubmissionKey();
  const [localOutcome, setLocalOutcome] = useState<Outcome | null>(null);
  const [failedDecision, setFailedDecision] = useState<
    "ALLOW" | "DECLINE" | null
  >(null);

  const callAt = Date.parse(walkInRequest.callAt);
  const secondsLeft = useCountdown(Number.isNaN(callAt) ? null : callAt);
  const visitorFirstName = firstNameOf(walkInRequest.visitorName);
  const outcome = localOutcome ?? outcomeFromStatus(walkInRequest);

  function decide(decision: "ALLOW" | "DECLINE") {
    setFailedDecision(null);
    decisionMutation.mutate(
      {
        walkInRequestId: walkInRequest.id,
        decision,
        idempotencyKey: keyFor({ id: walkInRequest.id, decision }),
      },
      {
        onSuccess() {
          setLocalOutcome({
            kind: decision === "ALLOW" ? "allowed" : "declined",
          });
        },
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          if (appError.code === "WALKIN_ALREADY_DECIDED") {
            setLocalOutcome({ kind: "alreadyAnswered" });
          } else if (appError.code === "WALKIN_EXPIRED") {
            setLocalOutcome({ kind: "expired" });
          } else {
            setFailedDecision(decision);
          }
        },
      },
    );
  }

  if (outcome !== null) {
    const walkInCopy = copy.home.walkIn;
    const message =
      outcome.kind === "allowed"
        ? walkInCopy.letInResult(visitorFirstName, walkInRequest.gate)
        : outcome.kind === "declined"
          ? walkInCopy.declinedResult(visitorFirstName, walkInRequest.gate)
          : outcome.kind === "expired"
            ? walkInCopy.expired(walkInRequest.gate, visitorFirstName)
            : walkInRequest.decidedByFirstName
              ? walkInCopy.alreadyAnsweredBy(
                  walkInRequest.decidedByFirstName,
                  visitorFirstName,
                )
              : walkInCopy.alreadyAnswered;
    return (
      <Banner
        tone={
          outcome.kind === "allowed"
            ? "allow"
            : outcome.kind === "expired"
              ? "check"
              : "neutral"
        }
        icon={outcome.kind === "expired" ? "clock" : "check"}
        announce="status"
        message={message}
      />
    );
  }

  const isCalling = secondsLeft === 0;
  const countdownText = isCalling
    ? walkInRequest.status === "ESCALATED"
      ? copy.home.walkIn.callingHousehold
      : copy.home.walkIn.callingYou
    : formatCountdown(secondsLeft);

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
          fraction={isCalling ? 0 : secondsLeft / FALLBACK_WINDOW_SECONDS}
          tone="check"
          accessibilityLabel={
            isCalling
              ? countdownText
              : copy.home.walkIn.countdownLabel(countdownText)
          }
        >
          {isCalling ? null : (
            <AppText
              style={{
                fontFamily: theme.fonts.numeric.bold,
                fontSize: theme.fontSizes.label,
                fontVariant: ["tabular-nums"],
              }}
            >
              {countdownText}
            </AppText>
          )}
        </RingProgress>
        <View style={styles.words}>
          <AppText variant="meta" tone="check" weight="bold">
            {isCalling
              ? countdownText
              : copy.home.walkIn.gateLine(walkInRequest.gate)}
          </AppText>
          <AppText variant="bodyLarge" weight="bold">
            {copy.home.walkIn.title(walkInRequest.visitorName)}
          </AppText>
          <AppText variant="bodySmall" tone="secondary">
            {copy.home.walkIn.detail(
              walkInRequest.purposeText?.trim() ||
                copy.home.walkIn.purpose[walkInRequest.purpose],
              walkInRequest.guardFirstName,
            )}
          </AppText>
        </View>
      </Pressable>
      {failedDecision !== null ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => decide(failedDecision)}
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
            disabled={decisionMutation.isPending}
            isLoading={
              decisionMutation.isPending &&
              decisionMutation.variables?.decision === "DECLINE"
            }
            onPress={() => decide("DECLINE")}
          />
        </View>
        <View style={styles.action}>
          <Button
            label={copy.home.walkIn.letIn}
            dimension="medium"
            disabled={decisionMutation.isPending}
            isLoading={
              decisionMutation.isPending &&
              decisionMutation.variables?.decision === "ALLOW"
            }
            onPress={() => decide("ALLOW")}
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
