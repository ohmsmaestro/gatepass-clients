// 103 · Landlord invite (LandlordInviteLink.dc.html)
import { formatDayDateAndTime } from "@gatepass/core";
import {
  AppText,
  Banner,
  BrandMark,
  Button,
  Card,
  Icon,
  KeyValueRows,
  Screen,
  TextLink,
  useTheme,
} from "@gatepass/mobile-ui";
import { coreColors, onDarkColors } from "@gatepass/tokens";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { generalErrorMessage } from "../../../shared/api/errors";
import {
  type InvitePreview,
  usePendingInviteStore,
  useRegistrationDraftStore,
} from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import { useResidentApp } from "../../auth";
import { type InviteLookup, useInvitePreview } from "../hooks/useInvitePreview";

const BADGE_EDGE_LENGTH = 72;

/**
 * The invite a landlord (or caretaker) opens from the estate's message.
 * Reached from the link `gatepass.ng/i/{code}` or from the code sheet on
 * 100. Loads the public preview and shows one state of it: the invite,
 * expired, used, cancelled, not found, a resident's invite, or a failure.
 */
export function InviteLandingScreen() {
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"InviteLanding">();
  const draftInviteCode = useRegistrationDraftStore(
    (draft) => draft.inviteCode,
  );
  const inviteCode = route.params?.code ?? draftInviteCode;
  const { lookup, retry } = useInvitePreview(inviteCode);
  const residentApp = useResidentApp();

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
    useRegistrationDraftStore.getState().acceptInvite(inviteCode, invite);
    navigation.navigate("SignupDetails");
  }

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
          <View style={styles.footer}>
            <Button
              label={copy.s103.accept}
              onPress={() => acceptInvite(lookup.invite)}
            />
            {signInLink}
          </View>
        }
      >
        <InviteSummary invite={lookup.invite} inviteCode={inviteCode ?? ""} />
      </Screen>
    );
  }

  return (
    <Screen
      scheme="brand"
      margin="flow"
      footer={<View style={styles.footer}>{signInLink}</View>}
    >
      <View style={styles.content}>
        <BrandMark wordmark={copy.common.wordmark} tone="lime" />
        {lookup.kind === "loading" ? (
          <InviteSkeleton />
        ) : (
          <InviteNotice
            lookup={lookup}
            isResidentAppMissing={residentApp.isMissing}
            onRetryPress={retry}
            onEnterCodePress={() => navigation.navigate("InviteCodeEntry")}
            onSignInPress={goToSignIn}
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
}

function InviteSummary({ invite, inviteCode }: InviteSummaryProps) {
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
            ? copy.s103.caretakerEyebrow(invite.estateName)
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
  onEnterCodePress: () => void;
  onSignInPress: () => void;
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
  const enterCodeButton = (
    <Button label={copy.s103.enterCode} onPress={onEnterCodePress} />
  );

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
      action = <Button label={copy.s103.signIn} onPress={onSignInPress} />;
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
