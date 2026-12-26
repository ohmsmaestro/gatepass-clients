// 103 · Landlord invite (LandlordInviteLink.dc.html)
import type { AppError } from "@gatepass/api-client";
import { formatDayDateAndTime, maskPhone } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  BrandMark,
  Button,
  Card,
  HeaderBar,
  Icon,
  KeyValueRows,
  Screen,
  TextLink,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { coreColors, onDarkColors } from "@gatepass/tokens";
import { type ReactNode, useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { navigationRef } from "../../../navigation/navigationRef";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { useOnboardingProgress } from "../../../shared/bootstrap/onboardingProgress";
import {
  type InvitePreview,
  usePendingInviteStore,
  useRegistrationDraftStore,
} from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { useResidentApp } from "../../auth";
import { useAcceptInviteOnAccount } from "../hooks/useAcceptInvite";
import { type InviteLookup, useInvitePreview } from "../hooks/useInvitePreview";
import { analytics } from "../../../shared/analytics/analytics";
import { invitePropertyName } from "../../../shared/api/pendingContractFields";

const BADGE_EDGE_LENGTH = 72;

/** The words for an invite the platform would not add to this account. */
function acceptRefusalMessage(error: AppError): string {
  switch (error.code) {
    case "INVITE_PHONE_MISMATCH":
      return copy.s103.phoneMismatch;
    case "INVITE_EXPIRED":
      return copy.s103.expiredNoName;
    case "INVITE_NOT_FOUND":
      return copy.s103.notFound;
    case "INVALID_STATE_TRANSITION":
      return copy.s103.used;
    default:
      return error.isNetworkError
        ? copy.states.offlineWrite
        : generalErrorMessage(error);
  }
}

/**
 * The invite a landlord (or caretaker) opens from the estate's message.
 * Reached from the link `gatepass.ng/i/{code}` or from the code sheet on
 * 100. Loads the public preview and shows one state of it: the invite,
 * expired, used, cancelled, not found, a resident's invite, or a failure.
 *
 * Signed out, "Accept invite" starts the sign-up (104). With a session
 * (TICKETS LND-137) it adds the invite to the current account and leaves:
 * back to where the user was, or to the set-up step the account now owes.
 */
export function InviteLandingScreen() {
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"InviteLanding">();
  const sessionStatus = useSessionStore((session) => session.status);
  const accountPhone = useSessionStore((session) => session.user?.phone);
  const draftInviteCode = useRegistrationDraftStore(
    (draft) => draft.inviteCode,
  );
  const inviteCode = route.params?.code ?? draftInviteCode;
  const { lookup, retry } = useInvitePreview(inviteCode);
  const residentApp = useResidentApp();
  const acceptOnAccount = useAcceptInviteOnAccount();
  const { continueOnboarding } = useOnboardingProgress();
  const isOffline = useWritesDisabledOffline();
  const showToast = useToast();
  const [acceptError, setAcceptError] = useState<AppError | null>(null);
  const isSignedIn =
    sessionStatus === "signedIn" || sessionStatus === "onboarding";

  // One event per invite and state shown ("ready", "expired", "notFound", …).
  const shownLookupKind =
    lookup.kind === "loading" ||
    lookup.kind === "noCode" ||
    lookup.kind === "failed"
      ? null
      : lookup.kind;
  useEffect(() => {
    if (shownLookupKind !== null) {
      analytics.track("lnd_invite_opened", { status: shownLookupKind });
    }
  }, [shownLookupKind, inviteCode]);

  /** "Sign in": the invite is accepted on the account that signs in. */
  function goToSignIn() {
    if (inviteCode !== null && lookup.kind === "ready") {
      usePendingInviteStore.getState().hold(inviteCode, "acceptAfterSignIn");
    }
    navigation.popTo("AuthStack", { screen: "SignIn" });
  }

  function acceptInvite(invite: InvitePreview) {
    if (inviteCode === null) {
      return;
    }
    analytics.track("lnd_invite_accept_tapped");
    useRegistrationDraftStore.getState().acceptInvite(inviteCode, invite);
    navigation.navigate("SignupDetails");
  }

  /** Signed in: back to where the user was when the link opened. */
  function leaveInvite() {
    if (navigation.canGoBack()) {
      navigation.goBack();
      return;
    }
    if (sessionStatus === "signedIn" && navigationRef.isReady()) {
      navigationRef.reset({ index: 0, routes: [{ name: "MainTabs" }] });
      return;
    }
    continueOnboarding();
  }

  /** Signed in: the invite joins the current account; no sign-up steps. */
  function acceptInviteOnAccount() {
    if (inviteCode === null) {
      return;
    }
    setAcceptError(null);
    analytics.track("lnd_invite_accept_tapped");
    acceptOnAccount.mutate(inviteCode, {
      onSuccess({ needsOnboarding }) {
        showToast(copy.signedInInvite.accepted);
        if (sessionStatus === "onboarding") {
          // The step the account owes now, or the main app.
          continueOnboarding();
        } else if (needsOnboarding) {
          // A new landlord profile: the root navigator swaps to set-up (107).
          useSessionStore.getState().setNeedsOnboarding(true);
        } else {
          leaveInvite();
        }
      },
      onError: (thrownValue) => setAcceptError(toAppError(thrownValue)),
    });
  }

  const signedInHeader = isSignedIn ? (
    <HeaderBar
      backAccessibilityLabel={copy.common.back}
      onBackPress={leaveInvite}
    />
  ) : null;

  const signInLink = (
    <TextLink
      leadingText={copy.s103.alreadyRegistered}
      label={copy.s103.signIn}
      onPress={goToSignIn}
    />
  );

  if (lookup.kind === "ready") {
    return (
      <Screen
        scheme="brand"
        margin="flow"
        footer={
          isSignedIn ? (
            <View style={styles.signedInFooter}>
              {acceptError ? (
                <Banner
                  tone="deny"
                  variant="row"
                  announce="alert"
                  message={acceptRefusalMessage(acceptError)}
                />
              ) : null}
              <OfflineWriteNotice />
              <Button
                label={copy.s103.accept}
                disabled={isOffline}
                isLoading={acceptOnAccount.isPending}
                onPress={acceptInviteOnAccount}
              />
            </View>
          ) : (
            <View style={styles.footer}>
              <Button
                label={copy.s103.accept}
                onPress={() => acceptInvite(lookup.invite)}
              />
              {signInLink}
            </View>
          )
        }
      >
        {signedInHeader}
        <InviteSummary
          invite={lookup.invite}
          inviteCode={inviteCode ?? ""}
          accountNotice={
            isSignedIn && accountPhone
              ? copy.signedInInvite.accountNotice(maskPhone(accountPhone))
              : undefined
          }
        />
      </Screen>
    );
  }

  return (
    <Screen
      scheme="brand"
      margin="flow"
      footer={
        isSignedIn ? undefined : <View style={styles.footer}>{signInLink}</View>
      }
    >
      {signedInHeader}
      <View style={styles.content}>
        <BrandMark wordmark={copy.common.wordmark} tone="lime" />
        {lookup.kind === "loading" ? (
          <InviteSkeleton />
        ) : (
          <InviteNotice
            lookup={lookup}
            isResidentAppMissing={residentApp.isMissing}
            onRetryPress={retry}
            // The code sheet is not registered during set-up.
            onEnterCodePress={
              sessionStatus === "onboarding"
                ? undefined
                : () => navigation.navigate("InviteCodeEntry")
            }
            // "Sign in" is for an account that is not signed in yet.
            onSignInPress={isSignedIn ? undefined : goToSignIn}
            onOpenResidentAppPress={() => void residentApp.open()}
          />
        )}
      </View>
    </Screen>
  );
}

interface InviteSummaryProps {
  invite: InvitePreview;
  inviteCode: string;
  /** Signed in: which account the invite will be added to. */
  accountNotice?: string;
}

function InviteSummary({
  invite,
  inviteCode,
  accountNotice,
}: InviteSummaryProps) {
  const theme = useTheme();
  const isCaretakerInvite = invite.type === "CARETAKER";
  return (
    <View style={styles.content}>
      <BrandMark wordmark={copy.common.wordmark} tone="lime" />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.badge,
          {
            backgroundColor: coreColors.lime,
            borderRadius: theme.radii.card,
          },
        ]}
      >
        <Icon name="building" size={36} color={coreColors.nightGreen} />
      </View>
      <View style={styles.heading}>
        <AppText variant="eyebrow" tone="action">
          {isCaretakerInvite
            ? // Adopt when contract field lands (LND-138): the property's
              // name; the estate's while the preview carries none.
              copy.s103.caretakerEyebrow(
                invitePropertyName(invite) ?? invite.estateName,
              )
            : copy.s103.eyebrow(invite.estateName)}
        </AppText>
        <AppText variant="largeTitle">
          {isCaretakerInvite
            ? copy.s103.caretakerHeading(invite.inviterName)
            : copy.s103.heading(invite.estateName)}
        </AppText>
        <AppText tone="secondary">
          {isCaretakerInvite ? copy.s103.caretakerBody : copy.s103.body}
        </AppText>
      </View>
      <Card style={styles.card}>
        <KeyValueRows
          rows={[
            { label: copy.s103.invitedBy, value: invite.inviterName },
            {
              label: isCaretakerInvite
                ? copy.s103.caretakerProperties
                : copy.s103.yourUnits,
              value: invite.unitsLabel,
            },
            { label: copy.s103.inviteCode, value: inviteCode, isNumeric: true },
            {
              label: copy.s103.expires,
              value: formatDayDateAndTime(invite.expiresAt),
            },
          ]}
        />
      </Card>
      {accountNotice ? <Banner tone="neutral" message={accountNotice} /> : null}
    </View>
  );
}

/** The shape of the invite while it loads. */
function InviteSkeleton() {
  const theme = useTheme();
  const blockStyle = {
    backgroundColor: onDarkColors.panel,
    borderRadius: theme.radii.field,
  };
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={copy.s103.loading}
      style={styles.skeleton}
    >
      <View style={[styles.badge, blockStyle]} />
      <View style={[styles.skeletonLineShort, blockStyle]} />
      <View style={[styles.skeletonHeading, blockStyle]} />
      <View style={[styles.skeletonLine, blockStyle]} />
      <View style={[styles.skeletonCard, blockStyle]} />
    </View>
  );
}

interface InviteNoticeProps {
  lookup: Exclude<InviteLookup, { kind: "ready" } | { kind: "loading" }>;
  isResidentAppMissing: boolean;
  onRetryPress: () => void;
  /** Left out where the code sheet cannot open. */
  onEnterCodePress?: () => void;
  /** Left out for a user who is already signed in. */
  onSignInPress?: () => void;
  onOpenResidentAppPress: () => void;
}

/** Every state of 103 in which there is no invite to accept. */
function InviteNotice({
  lookup,
  isResidentAppMissing,
  onRetryPress,
  onEnterCodePress,
  onSignInPress,
  onOpenResidentAppPress,
}: InviteNoticeProps) {
  let message: string;
  let action: ReactNode = null;
  const enterCodeButton = onEnterCodePress ? (
    <Button label={copy.s103.enterCode} onPress={onEnterCodePress} />
  ) : null;

  switch (lookup.kind) {
    case "noCode":
      message = copy.s103.noCode;
      action = enterCodeButton;
      break;
    case "notFound":
      message = copy.s103.notFound;
      action = enterCodeButton;
      break;
    case "expired":
      message = lookup.inviterName
        ? copy.s103.expired(lookup.inviterName)
        : copy.s103.expiredNoName;
      break;
    case "used":
      message = copy.s103.used;
      action = onSignInPress ? (
        <Button label={copy.s103.signIn} onPress={onSignInPress} />
      ) : null;
      break;
    case "cancelled":
      message = copy.s103.cancelled;
      break;
    case "resident":
      message = copy.s103.residentInvite;
      action = (
        <Button
          label={copy.s103.openResidentApp}
          onPress={onOpenResidentAppPress}
        />
      );
      break;
    case "failed":
      message = lookup.error.isNetworkError
        ? copy.common.offline
        : `${copy.s103.loadFailed} ${generalErrorMessage(lookup.error)}`;
      action = <Button label={copy.common.tryAgain} onPress={onRetryPress} />;
      break;
  }

  return (
    <View style={styles.notice}>
      <AppText variant="flowHeading">{copy.s103.noticeHeading}</AppText>
      <AppText tone="secondary" accessibilityLiveRegion="polite">
        {message}
      </AppText>
      {lookup.kind === "resident" && isResidentAppMissing ? (
        <Banner tone="neutral" message={copy.s103.residentAppMissing} />
      ) : null}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24, paddingTop: 8 },
  footer: { gap: 4 },
  signedInFooter: { gap: 8 },
  badge: {
    width: BADGE_EDGE_LENGTH,
    height: BADGE_EDGE_LENGTH,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: { gap: 10 },
  card: { paddingVertical: 4 },
  notice: { gap: 16, paddingTop: 24 },
  skeleton: { gap: 16 },
  skeletonLineShort: { height: 14, width: "45%" },
  skeletonHeading: { height: 72 },
  skeletonLine: { height: 44 },
  skeletonCard: { height: 200 },
});
