// 20 · Pass ready to share (PassShare.dc.html)
import { OfflineWriteNotice } from "@gatepass/mobile-shell/native";
import {
  AppText,
  Banner,
  Button,
  Icon,
  IconButton,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  TextLink,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import * as WebBrowser from "expo-web-browser";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { analytics } from "../../../lib/analytics";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import {
  type ShareOutcome,
  copyToClipboard,
  openShareSheet,
  shareBySms,
  shareOnWhatsApp,
} from "../../../lib/externalLinks";
import { PassTicketCard } from "../components/PassTicketCard";
import { RejectedPassRow } from "../components/RejectedPassRow";
import {
  type ShareChannelKey,
  ShareChannels,
} from "../components/ShareChannels";
import { usePassHome } from "../hooks/usePassHome";
import { useRecordPassShare, useRevokePass } from "../hooks/usePassMutations";
import { usePass } from "../hooks/usePasses";
import { passErrorMessage } from "../model/passErrors";
import {
  type Pass,
  isPassOpen,
  passGateCode,
  passGuestFirstName,
} from "../model/passView";
import { passShareMessage } from "../model/shareMessage";
import {
  type OfflinePassQueueItem,
  offlinePassAsPass,
  removeOfflinePass,
  useOfflinePass,
} from "../offline/offlinePassCreation";

const COPIED_MILLISECONDS = 2_000;

/**
 * After a pass is made (and from "Share" on the detail): the ticket with
 * the QR of the signed token and the gate code, and the ways to send it.
 * Each share target that opens is recorded on the pass. A pass made
 * without internet opens here from the phone's queue with the chip
 * "Waiting": its QR and code work at the gate, its link does not exist yet.
 */
export function PassShare() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"PassShare">();
  const passId = route.params?.passId;
  // A pass made without internet is drawn from the phone's queue until the
  // platform has stored it (it keeps the same id).
  const queuedPass = useOfflinePass(passId);
  const passQuery = usePass(queuedPass === undefined ? passId : undefined);
  const pass =
    queuedPass === undefined
      ? passQuery.data
      : offlinePassAsPass(queuedPass, new Date());

  return (
    <Screen scheme="brand" margin="flow" contentStyle={styles.content}>
      <TopBar
        status={
          route.params?.createdInSeconds !== undefined
            ? copy.passes.share.createdIn(route.params.createdInSeconds)
            : copy.passes.share.ready
        }
        hasTick={route.params?.createdInSeconds !== undefined}
        onBackPress={() => navigation.goBack()}
        onDonePress={() => navigation.popTo("MainTabs", { screen: "Home" })}
      />
      {pass ? (
        <ShareBody pass={pass} queuedPass={queuedPass} />
      ) : passQuery.isError ? (
        <LoadFailedState
          error={passQuery.error}
          onRetryPress={() => void passQuery.refetch()}
          isRetrying={passQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.passes.share.loadingLabel}>
          <View style={styles.skeleton}>
            <SkeletonBlock height={420} shape="hero" />
            <SkeletonBlock height={84} shape="card" />
          </View>
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface TopBarProps {
  status: string;
  hasTick: boolean;
  onBackPress: () => void;
  onDonePress: () => void;
}

function TopBar({ status, hasTick, onBackPress, onDonePress }: TopBarProps) {
  const theme = useTheme();
  return (
    <View style={styles.topBar}>
      <IconButton
        icon="chevronLeft"
        accessibilityLabel={copy.common.back}
        onPress={onBackPress}
      />
      <View accessible accessibilityRole="text" style={styles.status}>
        {hasTick ? (
          <Icon name="check" size={16} color={theme.colors.accent} />
        ) : null}
        <AppText variant="bodySmall" weight="semiBold" numberOfLines={1}>
          {status}
        </AppText>
      </View>
      <TextLink label={copy.passes.share.done} onPress={onDonePress} />
    </View>
  );
}

interface TextActionProps {
  label: string;
  color: string;
  isDisabled: boolean;
  onPress: () => void;
}

/** One of the text actions under the share buttons: "Edit time", "Revoke pass". */
function TextAction({ label, color, isDisabled, onPress }: TextActionProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.textAction,
        {
          minHeight: theme.sizes.touchTarget,
          opacity: isDisabled ? 0.5 : 1,
        },
      ]}
    >
      <AppText variant="bodySmall" weight="bold" style={{ color }}>
        {label}
      </AppText>
    </Pressable>
  );
}

interface ShareBodyProps {
  pass: Pass;
  /** Set while the pass exists on this phone only. */
  queuedPass?: OfflinePassQueueItem;
}

function ShareBody({ pass, queuedPass }: ShareBodyProps) {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const passHome = usePassHome();
  const recordShare = useRecordPassShare();
  const revokePass = useRevokePass();
  const [hasCopiedCode, setCopiedCode] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current !== null) {
        clearTimeout(copiedTimer.current);
      }
    },
    [],
  );

  const guestFirstName = passGuestFirstName(pass);
  const gateCode = passGateCode(pass);
  const isWaiting = queuedPass !== undefined;
  const isRejected = queuedPass?.state === "REJECTED";
  const isOpen = isPassOpen(pass) && !isRejected;
  const shareContext = {
    unitLabel: passHome.unitLabel,
    estateName: pass.estateName || passHome.estateName,
  };

  function copyCode() {
    if (!pass.gateCode) {
      return;
    }
    void copyToClipboard(pass.gateCode).then((wasCopied) => {
      if (!wasCopied) {
        return;
      }
      setCopiedCode(true);
      if (copiedTimer.current !== null) {
        clearTimeout(copiedTimer.current);
      }
      copiedTimer.current = setTimeout(
        () => setCopiedCode(false),
        COPIED_MILLISECONDS,
      );
    });
  }

  function recordOutcome(shareOutcome: ShareOutcome) {
    if (shareOutcome === "failed") {
      showToast(copy.passes.share.shareFailed);
      return;
    }
    if (isWaiting) {
      // The platform does not have the pass yet; there is nothing to record on.
      return;
    }
    recordShare.mutate({
      passId: pass.id,
      channel:
        shareOutcome === "whatsApp"
          ? "WHATSAPP"
          : shareOutcome === "sms"
            ? "SMS"
            : "OTHER",
    });
  }

  function share(channel: ShareChannelKey) {
    // A waiting pass has no public page: the code alone gets the guest in.
    const message = passShareMessage(pass, shareContext, new Date(), {
      includeLink: !isWaiting,
    });
    switch (channel) {
      case "WHATSAPP":
        // Falls back to the share sheet when WhatsApp is not installed.
        void shareOnWhatsApp(message).then(recordOutcome);
        return;
      case "SMS":
        void shareBySms(message).then(recordOutcome);
        return;
      case "COPY_LINK":
        void copyToClipboard(pass.publicUrl).then((wasCopied) => {
          if (wasCopied) {
            showToast(copy.passes.share.linkCopied);
            recordShare.mutate({ passId: pass.id, channel: "COPY_LINK" });
          } else {
            showToast(copy.passes.share.shareFailed);
          }
        });
        return;
      case "OTHER":
        void openShareSheet(message).then((wasShown) =>
          recordOutcome(wasShown ? "shareSheet" : "failed"),
        );
    }
  }

  function preview() {
    // The guest page is the platform's public web page (ADR-08).
    analytics.track("pass_preview_opened");
    void WebBrowser.openBrowserAsync(pass.publicUrl).catch(() =>
      showToast(copy.passes.share.shareFailed),
    );
  }

  function revoke() {
    setActionError(null);
    revokePass.mutate(pass.id, {
      onSuccess() {
        navigation.replace("PassCancelled", {
          passId: pass.id,
          variant: pass.type === "EVENT" ? "event" : "pass",
          gateCode,
        });
      },
      onError(thrownValue) {
        setActionError(passErrorMessage(toAppError(thrownValue), passHome));
      },
    });
  }

  return (
    <View style={styles.body}>
      <PassTicketCard
        pass={pass}
        estateName={shareContext.estateName}
        unitLabel={passHome.unitLabel}
        hostFirstName={pass.hostName || passHome.viewerFirstName}
        isWaiting={isWaiting && !isRejected}
        hasCopiedCode={hasCopiedCode}
        onCopyCodePress={copyCode}
      />
      {queuedPass !== undefined && isRejected ? (
        <RejectedPassRow
          queuedPass={queuedPass}
          onRemovePress={() => {
            void removeOfflinePass(queuedPass.clientRef);
            navigation.goBack();
          }}
        />
      ) : isOpen ? (
        <>
          <View style={styles.send}>
            <AppText variant="label" tone="secondary">
              {guestFirstName
                ? copy.passes.share.sendTo(guestFirstName)
                : copy.passes.share.sendToGuest}
            </AppText>
            <ShareChannels
              onChannelPress={share}
              disabledChannels={
                isWaiting
                  ? {
                      WHATSAPP: copy.passes.share.waitingLinkHint,
                      COPY_LINK: copy.passes.share.waitingLinkHint,
                    }
                  : undefined
              }
            />
            {isWaiting ? (
              <AppText variant="meta" tone="secondary" align="center">
                {copy.passes.share.waitingLinkHint}
              </AppText>
            ) : null}
          </View>
          <Button
            label={
              guestFirstName
                ? copy.passes.share.preview(guestFirstName)
                : copy.passes.share.previewGuest
            }
            variant="secondary"
            leadingIcon={
              <Icon name="eye" size={18} color={theme.colors.textPrimary} />
            }
            disabled={!isOnline || isWaiting}
            onPress={preview}
          />
          {actionError ? (
            <Banner tone="deny" announce="alert" message={actionError} />
          ) : null}
          <View style={styles.textActions}>
            <TextAction
              label={copy.passes.share.editTime}
              color={theme.colors.textPrimary}
              isDisabled={!isOnline || isWaiting || revokePass.isPending}
              onPress={() =>
                // A staff pass is days and hours, not one window: its own
                // screen edits those.
                pass.type === "STAFF"
                  ? navigation.navigate("StaffPass", { passId: pass.id })
                  : navigation.navigate("WhenSheet", { passId: pass.id })
              }
            />
            <AppText tone="secondary">·</AppText>
            <TextAction
              label={copy.passes.share.revokePass}
              // Red tint, readable on the dark screen.
              color={theme.colors.status.deny.background}
              isDisabled={!isOnline || isWaiting || revokePass.isPending}
              onPress={revoke}
            />
          </View>
          <OfflineWriteNotice message={copy.passes.share.needsInternet} />
        </>
      ) : (
        <Banner tone="neutral" message={copy.passes.share.notShareable} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  topBar: { flexDirection: "row", alignItems: "center", gap: 12 },
  status: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  skeleton: { gap: 16 },
  body: { gap: 18 },
  send: { gap: 10 },
  textActions: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  textAction: { justifyContent: "center", paddingHorizontal: 12 },
});
