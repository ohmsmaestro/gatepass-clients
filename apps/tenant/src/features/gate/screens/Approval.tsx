// 27 · Walk-in approval on lock screen (Approval.dc.html)
// The in-app request view (TEN-160); its layout is not designed and is
// built from the notification card of the artboard.
import { formatCountdown } from "@gatepass/core";
import {
  AppText,
  Avatar,
  Button,
  ErrorState,
  HeaderBar,
  Icon,
  IconButton,
  RingProgress,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { Image, Modal, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { toAppError } from "../../../lib/errors";
import { useWalkInAnswer, useWalkInRequest } from "../hooks/useWalkInRequest";
import {
  type WalkInRequest,
  announcedSeconds,
  countdownRingFraction,
} from "../model/walkInState";
import {
  outcomeDetail,
  outcomeHeadline,
  walkInPurposeWords,
} from "../model/walkInWords";

const PHOTO_HEIGHT = 220;
const RING_DIAMETER = 96;

/**
 * The full walk-in request: the guard's photo of the visitor, who is at
 * which gate and why, the countdown to the automated call, and "Decline" /
 * "Let in". Once answered (here, from the lock screen, on the call or by
 * the household) it shows the outcome with "Done".
 */
export function Approval() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"WalkInRequest">();
  const requestId = route.params?.requestId;
  const walkInQuery = useWalkInRequest(requestId);
  const walkInRequest = walkInQuery.data;

  const goHome = () => navigation.navigate("MainTabs", { screen: "Home" });
  const errorCode = walkInQuery.isError
    ? toAppError(walkInQuery.error).code
    : null;
  const isGone =
    requestId === undefined ||
    errorCode === "NOT_FOUND" ||
    (walkInQuery.isError && toAppError(walkInQuery.error).status === 404);

  return (
    <Screen>
      <HeaderBar
        title={copy.gate.walkIn.headerTitle}
        onBackPress={() => navigation.goBack()}
      />
      {walkInRequest ? (
        <RequestBody
          // A different request starts with a clean answer.
          key={walkInRequest.id}
          walkInRequest={walkInRequest}
          onDonePress={goHome}
        />
      ) : isGone ? (
        <View style={styles.settled}>
          <ErrorState title={copy.gate.walkIn.notFound} />
          <Button label={copy.gate.walkIn.done} onPress={goHome} />
        </View>
      ) : walkInQuery.isError ? (
        <LoadFailedState
          error={walkInQuery.error}
          onRetryPress={() => void walkInQuery.refetch()}
          isRetrying={walkInQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.gate.walkIn.loadingLabel}>
          <View style={styles.body}>
            <SkeletonBlock height={PHOTO_HEIGHT} shape="card" />
            <SkeletonBlock height={28} width="80%" shape="line" />
            <SkeletonBlock height={18} width="60%" shape="line" />
            <SkeletonBlock height={RING_DIAMETER} shape="card" />
          </View>
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface RequestBodyProps {
  walkInRequest: WalkInRequest;
  onDonePress: () => void;
}

function RequestBody({ walkInRequest, onDonePress }: RequestBodyProps) {
  const theme = useTheme();
  const tenantContext = useTenantContext();
  const canAnswer = useCan("walkIn.answer");
  const walkInAnswer = useWalkInAnswer(walkInRequest);
  const { outcome, phase, secondsUntilCall, pendingDecision, failedDecision } =
    walkInAnswer;
  const walkInCopy = copy.gate.walkIn;
  const isCounting = phase === "counting";
  const isSending = pendingDecision !== null;

  return (
    <View style={styles.body}>
      <VisitorPhoto
        photoUrl={walkInRequest.photoUrl}
        visitorName={walkInRequest.visitorName}
      />
      <View style={styles.words}>
        <AppText variant="heading">
          {walkInCopy.title(walkInRequest.visitorName, walkInRequest.gate)}
        </AppText>
        <AppText tone="secondary">
          {walkInCopy.body(
            walkInPurposeWords(walkInRequest),
            tenantContext?.unitLabel ?? "",
          )}
        </AppText>
      </View>
      {outcome !== null ? (
        <View style={styles.settled}>
          <View
            accessibilityRole="summary"
            accessibilityLiveRegion="polite"
            style={[
              styles.outcome,
              {
                borderRadius: theme.radii.card,
                borderColor: theme.colors.border,
                backgroundColor: theme.colors.surface,
              },
            ]}
          >
            <View
              style={[
                styles.outcomeTile,
                {
                  borderRadius: theme.radii.tile,
                  backgroundColor:
                    outcome.kind === "allowed"
                      ? theme.colors.status.allow.background
                      : outcome.kind === "declined"
                        ? theme.colors.status.deny.background
                        : theme.colors.status.neutral.background,
                },
              ]}
            >
              <Icon
                name={
                  outcome.kind === "allowed"
                    ? "check"
                    : outcome.kind === "declined"
                      ? "close"
                      : "clock"
                }
                size={22}
                color={
                  outcome.kind === "allowed"
                    ? theme.colors.status.allow.text
                    : outcome.kind === "declined"
                      ? theme.colors.status.deny.text
                      : theme.colors.status.neutral.text
                }
              />
            </View>
            <View style={styles.outcomeWords}>
              <AppText variant="bodyLarge" weight="bold">
                {outcomeHeadline(outcome, walkInRequest)}
              </AppText>
              {outcomeDetail(outcome, walkInRequest) ? (
                <AppText variant="bodySmall" tone="secondary">
                  {outcomeDetail(outcome, walkInRequest)}
                </AppText>
              ) : null}
            </View>
          </View>
          <Button label={walkInCopy.done} onPress={onDonePress} />
        </View>
      ) : (
        <>
          <View style={styles.countdown}>
            <RingProgress
              diameter={RING_DIAMETER}
              fraction={
                isCounting ? countdownRingFraction(secondsUntilCall) : 0
              }
              tone="check"
              accessibilityLabel={
                isCounting
                  ? walkInCopy.countdownLabel(
                      formatCountdown(announcedSeconds(secondsUntilCall)),
                    )
                  : phase === "householdCalling"
                    ? walkInCopy.callingHousehold
                    : walkInCopy.callingYou
              }
            >
              {isCounting ? (
                <AppText
                  style={{
                    fontFamily: theme.fonts.numeric.bold,
                    fontSize: theme.fontSizes.section,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {formatCountdown(secondsUntilCall)}
                </AppText>
              ) : (
                <Icon
                  name="call"
                  size={28}
                  color={theme.colors.status.check.text}
                />
              )}
            </RingProgress>
            <AppText
              variant="bodySmall"
              tone="check"
              weight="semiBold"
              style={styles.callLine}
            >
              {isCounting
                ? walkInCopy.callLine(formatCountdown(secondsUntilCall))
                : phase === "householdCalling"
                  ? walkInCopy.callingHousehold
                  : walkInCopy.callingYou}
            </AppText>
          </View>
          {failedDecision !== null ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => walkInAnswer.decide(failedDecision)}
            >
              <AppText variant="bodySmall" tone="deny" accessibilityRole="alert">
                {walkInCopy.sendFailed}
              </AppText>
            </Pressable>
          ) : null}
          {canAnswer ? (
            <View style={styles.actions}>
              <View style={styles.action}>
                <Button
                  label={walkInCopy.decline}
                  variant="secondary"
                  disabled={isSending}
                  isLoading={pendingDecision === "DECLINE"}
                  onPress={() => walkInAnswer.decide("DECLINE")}
                />
              </View>
              <View style={styles.action}>
                <Button
                  label={walkInCopy.letIn}
                  disabled={isSending}
                  isLoading={pendingDecision === "ALLOW"}
                  onPress={() => walkInAnswer.decide("ALLOW")}
                />
              </View>
            </View>
          ) : (
            <AppText variant="bodySmall" tone="secondary">
              {copy.states.accessDenied}
            </AppText>
          )}
        </>
      )}
    </View>
  );
}

interface VisitorPhotoProps {
  photoUrl: string | null;
  visitorName: string;
}

/** The guard's photo of the visitor, enlarged on tap; initials when there is none or it fails. */
function VisitorPhoto({ photoUrl, visitorName }: VisitorPhotoProps) {
  const theme = useTheme();
  const safeAreaInsets = useSafeAreaInsets();
  const [hasFailed, setFailed] = useState(false);
  const [isEnlarged, setEnlarged] = useState(false);

  if (photoUrl === null || hasFailed) {
    return (
      <View
        style={[
          styles.photo,
          styles.photoFallback,
          {
            borderRadius: theme.radii.card,
            backgroundColor: theme.colors.surfaceAlternate,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <Avatar
          initials={initialsOf(visitorName)}
          tone="navy"
          dimension="large"
        />
      </View>
    );
  }

  return (
    <>
      <Pressable
        accessibilityRole="imagebutton"
        accessibilityLabel={copy.gate.walkIn.photoLabel(visitorName)}
        onPress={() => setEnlarged(true)}
      >
        <Image
          source={{ uri: photoUrl }}
          resizeMode="cover"
          onError={() => setFailed(true)}
          style={[styles.photo, { borderRadius: theme.radii.card }]}
        />
      </Pressable>
      <Modal
        visible={isEnlarged}
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setEnlarged(false)}
      >
        <View
          style={[
            styles.enlarged,
            {
              backgroundColor: theme.colors.textPrimary,
              paddingTop: safeAreaInsets.top + 8,
              paddingBottom: safeAreaInsets.bottom + 8,
            },
          ]}
        >
          <View style={styles.enlargedClose}>
            <IconButton
              icon="close"
              accessibilityLabel={copy.gate.walkIn.closePhoto}
              onPress={() => setEnlarged(false)}
            />
          </View>
          <Image
            source={{ uri: photoUrl }}
            resizeMode="contain"
            accessibilityIgnoresInvertColors
            style={styles.enlargedImage}
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 16 },
  words: { gap: 6 },
  photo: { width: "100%", height: PHOTO_HEIGHT },
  photoFallback: {
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  countdown: { flexDirection: "row", alignItems: "center", gap: 16 },
  callLine: { flex: 1 },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1 },
  settled: { gap: 16 },
  outcome: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderWidth: 1,
  },
  outcomeTile: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  outcomeWords: { flex: 1, gap: 2 },
  enlarged: { flex: 1, paddingHorizontal: 12 },
  enlargedClose: { alignItems: "flex-end" },
  enlargedImage: { flex: 1 },
});
