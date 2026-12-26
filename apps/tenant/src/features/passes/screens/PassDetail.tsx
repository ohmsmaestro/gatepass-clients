// 22 · Pass detail (PassDetail.dc.html)
import {
  AppText,
  Banner,
  Button,
  ErrorState,
  HeaderBar,
  Icon,
  type IconName,
  IconButton,
  Screen,
  SectionHeading,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
  useCountdown,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useIsFocused } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import { useIsRealtimeConnected } from "../../../data/realtime";
import { useCan } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import { ActivityTimeline } from "../components/ActivityTimeline";
import { PassSummaryCard } from "../components/PassSummaryCard";
import { usePassHome } from "../hooks/usePassHome";
import {
  useExtendPass,
  useRevokePass,
  useUndoRevokePass,
} from "../hooks/usePassMutations";
import { useFileUrl, usePass } from "../hooks/usePasses";
import { activityRows, gatePhotoOf } from "../model/passActivity";
import { passErrorMessage } from "../model/passErrors";
import { undoDeadline } from "../model/undoWindow";
import {
  type PassDetail as PassWithActivity,
  isPassOpen,
  passCardStatusChip,
  passGateCode,
} from "../model/passView";

/** Without the live connection, the detail is re-read this often while it is on screen. */
const REFRESH_MILLISECONDS = 20_000;

/**
 * One pass: the dark card with the code, "+1 hour", "Edit" and "Share"
 * while it can still be used, the activity list and "Revoke pass". A pass
 * that is used, expired or revoked is read-only.
 */
export function PassDetail() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"PassDetail">();
  const passId = route.params?.passId;
  const isFocused = useIsFocused();
  const isRealtimeConnected = useIsRealtimeConnected();
  const passQuery = usePass(passId);
  const pass = passQuery.data;
  const canManagePasses = useCan("passes.manage");
  const refetchPass = passQuery.refetch;

  useEffect(() => {
    // `pass.updated` re-reads the pass; this is the fallback without it.
    if (!isFocused || isRealtimeConnected) {
      return undefined;
    }
    const interval = setInterval(() => void refetchPass(), REFRESH_MILLISECONDS);
    return () => clearInterval(interval);
  }, [isFocused, isRealtimeConnected, refetchPass]);

  // Opened by a guard's "ask host" push (`ask`): the question sheet comes
  // up over the detail, once.
  const shouldAsk = route.params?.ask === true;
  const hasOpenedAsk = useRef(false);
  useEffect(() => {
    if (shouldAsk && passId !== undefined && !hasOpenedAsk.current) {
      hasOpenedAsk.current = true;
      navigation.navigate("HostRequestSheet", { passId });
    }
  }, [shouldAsk, passId, navigation]);

  const backToPasses = () =>
    navigation.navigate("MainTabs", { screen: "Passes" });
  const isGone =
    passQuery.isError && toAppError(passQuery.error).code === "NOT_FOUND";

  return (
    <Screen>
      <HeaderBar
        title={pass ? copy.passes.typePass[pass.type] : undefined}
        onBackPress={() => navigation.goBack()}
        rightSlot={
          pass && isPassOpen(pass) && canManagePasses ? (
            <IconButton
              icon="share"
              accessibilityLabel={copy.passes.detail.shareAgain}
              onPress={() =>
                navigation.navigate("PassShare", { passId: pass.id })
              }
            />
          ) : undefined
        }
      />
      {pass ? (
        <DetailBody
          pass={pass}
          refreshError={passQuery.error}
          dataUpdatedAt={passQuery.dataUpdatedAt}
          onRefreshPress={() => void passQuery.refetch()}
        />
      ) : isGone || passId === undefined ? (
        <View style={styles.gone}>
          <ErrorState title={copy.passes.detail.notFoundTitle} />
          <Button
            label={copy.passes.detail.backToPasses}
            onPress={backToPasses}
          />
        </View>
      ) : passQuery.isError ? (
        <LoadFailedState
          error={passQuery.error}
          onRetryPress={() => void passQuery.refetch()}
          isRetrying={passQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.passes.detail.loadingLabel}>
          <View style={styles.body}>
            <SkeletonHero height={228} />
            <SkeletonBlock height={76} shape="card" />
            <SkeletonListCard rowCount={4} />
          </View>
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface DetailBodyProps {
  pass: PassWithActivity;
  refreshError: unknown;
  dataUpdatedAt: number;
  onRefreshPress: () => void;
}

function DetailBody({
  pass,
  refreshError,
  dataUpdatedAt,
  onRefreshPress,
}: DetailBodyProps) {
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const passHome = usePassHome();
  const canManagePasses = useCan("passes.manage");
  const extendPass = useExtendPass();
  const revokePass = useRevokePass();
  const undoRevoke = useUndoRevokePass();
  /** The platform's sentence once "+1 hour" reached the estate's limit. */
  const [extendLimitMessage, setExtendLimitMessage] = useState<string | null>(
    null,
  );
  const [actionError, setActionError] = useState<string | null>(null);

  const gatePhoto = gatePhotoOf(pass);
  const gatePhotoQuery = useFileUrl(gatePhoto?.fileId);

  const now = new Date();
  const isOpen = isPassOpen(pass);
  const isRevoked = pass.status === "REVOKED";
  const undoSecondsLeft = useCountdown(undoDeadline(pass));
  const canUndo = isRevoked && undoSecondsLeft > 0 && canManagePasses;
  const isBusy =
    extendPass.isPending || revokePass.isPending || undoRevoke.isPending;

  const estateName = pass.estateName || passHome.estateName;
  const gateText =
    pass.gateName === null
      ? copy.passes.detail.anyGate(estateName)
      : copy.passes.detail.oneGate(pass.gateName, estateName);

  function extend() {
    setActionError(null);
    extendPass.mutate(pass.id, {
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        if (appError.code === "PASS_LIMIT_DURATION") {
          setExtendLimitMessage(passErrorMessage(appError, passHome));
        } else {
          setActionError(passErrorMessage(appError, passHome));
        }
      },
    });
  }

  function revoke() {
    setActionError(null);
    const gateCode = passGateCode(pass);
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

  function undo() {
    undoRevoke.mutate(pass.id, {
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        showToast(
          appError.code === "PASS_UNDO_WINDOW_PASSED"
            ? copy.passes.detail.undoTooLate
            : passErrorMessage(appError, passHome),
        );
      },
    });
  }

  return (
    <View style={styles.body}>
      <StaleDataBanner
        error={refreshError}
        dataUpdatedAt={dataUpdatedAt}
        onRetryPress={onRefreshPress}
      />
      <PassSummaryCard
        pass={pass}
        statusChip={passCardStatusChip(pass)}
        gateText={gateText}
        now={now}
      />
      {pass.suspended && isOpen ? (
        <Banner
          tone="check"
          icon="warning"
          message={copy.passes.detail.accessPaused(estateName)}
        />
      ) : null}
      {isRevoked ? (
        <Banner tone="deny" announce="status">
          <View style={styles.revokedBanner}>
            <AppText variant="bodySmall" style={styles.revokedText}>
              {copy.passes.detail.revokedBanner}
            </AppText>
            {canUndo ? (
              <Button
                label={copy.passes.detail.undo}
                variant="secondary"
                dimension="small"
                isBlock={false}
                isLoading={undoRevoke.isPending}
                disabled={!isOnline}
                onPress={undo}
              />
            ) : null}
          </View>
        </Banner>
      ) : null}
      {isOpen && canManagePasses ? (
        <View style={styles.tilesBlock}>
          <View accessibilityLabel={copy.passes.detail.actionsLabel} style={styles.tiles}>
            <ActionTile
              icon="clock"
              label={copy.passes.detail.plusOneHour}
              isLoading={extendPass.isPending}
              isDisabled={!isOnline || isBusy || extendLimitMessage !== null}
              onPress={extend}
            />
            <ActionTile
              icon="pencil"
              label={copy.passes.detail.edit}
              isDisabled={!isOnline || isBusy}
              onPress={() => navigation.navigate("NewPass", { passId: pass.id })}
            />
            <ActionTile
              icon="share"
              label={copy.passes.detail.share}
              isDisabled={isBusy}
              onPress={() =>
                navigation.navigate("PassShare", { passId: pass.id })
              }
            />
          </View>
          {extendLimitMessage ? (
            <AppText variant="meta" tone="secondary" accessibilityRole="alert">
              {extendLimitMessage}
            </AppText>
          ) : !isOnline ? (
            <AppText variant="meta" tone="secondary">
              {copy.passes.detail.needsInternet}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {actionError ? (
        <Banner tone="deny" announce="alert" message={actionError} />
      ) : null}
      <View style={styles.section}>
        <SectionHeading title={copy.passes.detail.activityHeading} />
        <ActivityTimeline
          rows={activityRows(
            pass,
            {
              unitLabel: passHome.unitLabel,
              viewerFullName: passHome.viewerFullName,
            },
            now,
          )}
          gatePhoto={gatePhoto}
          gatePhotoUrl={gatePhotoQuery.data}
        />
      </View>
      {isOpen && canManagePasses ? (
        <Button
          label={copy.passes.detail.revokePass}
          variant="destructiveOutline"
          isLoading={revokePass.isPending}
          disabled={!isOnline || isBusy}
          onPress={revoke}
        />
      ) : null}
    </View>
  );
}

interface ActionTileProps {
  icon: IconName;
  label: string;
  isLoading?: boolean;
  isDisabled: boolean;
  onPress: () => void;
}

/** One of the three action tiles under the pass card. */
function ActionTile({
  icon,
  label,
  isLoading = false,
  isDisabled,
  onPress,
}: ActionTileProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled, busy: isLoading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          borderRadius: theme.radii.card,
          borderColor: theme.colors.border,
          backgroundColor: theme.colors.surface,
          opacity: isDisabled && !isLoading ? 0.5 : 1,
          transform: [{ scale: pressed ? theme.motion.pressScale : 1 }],
        },
      ]}
    >
      <Icon name={icon} size={22} color={theme.colors.accent} />
      <AppText variant="label">{label}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 16 },
  gone: { flex: 1, justifyContent: "center", gap: 16 },
  revokedBanner: { flexDirection: "row", alignItems: "center", gap: 12 },
  revokedText: { flex: 1 },
  tilesBlock: { gap: 8 },
  tiles: { flexDirection: "row", gap: 10 },
  tile: {
    flex: 1,
    minHeight: 76,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderWidth: 1,
  },
  section: { gap: 12 },
});
