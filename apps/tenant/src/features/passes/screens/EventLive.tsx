// 26 · Event arrivals (EventLive.dc.html)
import { formatDayAndDate, formatTime } from "@gatepass/core";
import {
  AppText,
  Avatar,
  Banner,
  Button,
  CodeText,
  ConfirmSheet,
  ErrorState,
  HeaderBar,
  HeroCard,
  Icon,
  type IconName,
  ListCard,
  ListRow,
  RingProgress,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
  StatusPill,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { useIsFocused } from "@react-navigation/native";
import { useEffect, useState } from "react";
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
import type { EventArrivals } from "../api/passesApi";
import { usePassHome } from "../hooks/usePassHome";
import { useEndPass, useUpdatePass } from "../hooks/usePassMutations";
import {
  useEventArrivals,
  usePass,
  usePassOptions,
} from "../hooks/usePasses";
import { GUEST_LIMIT_STEP, eventPhase } from "../model/eventForm";
import { passErrorMessage } from "../model/passErrors";
import {
  type PassDetail,
  type PassStatusChip,
  passDisplayName,
  passGateCode,
} from "../model/passView";

const liveCopy = copy.staffAndEventPasses.live;

/** The pass is re-read this often while no live messages arrive. */
const REFRESH_MILLISECONDS = 20_000;
const RING_DIAMETER = 132;

/** `11:00 pm` → `11 pm`, as the card says "until 11 pm". */
function compactTime(timeText: string): string {
  return timeText.replace(":00", "");
}

/**
 * A running event: how many of the guest limit have arrived, the shared
 * code, "+5", "Share" and "End", and who came through which gate. Updated
 * by live messages; re-read every 20 seconds while they are not arriving.
 */
export function EventLive() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"EventLive">();
  const passId = route.params?.passId;
  const isFocused = useIsFocused();
  const isRealtimeConnected = useIsRealtimeConnected();
  const shouldPoll = isFocused && !isRealtimeConnected;
  const passQuery = usePass(passId);
  const arrivalsQuery = useEventArrivals(passId, { shouldPoll });
  const pass = passQuery.data;
  const refetchPass = passQuery.refetch;

  useEffect(() => {
    if (!shouldPoll) {
      return undefined;
    }
    const interval = setInterval(() => void refetchPass(), REFRESH_MILLISECONDS);
    return () => clearInterval(interval);
  }, [shouldPoll, refetchPass]);

  const isGone =
    passQuery.isError && toAppError(passQuery.error).code === "NOT_FOUND";
  const phase = pass ? eventPhase(pass, new Date()) : undefined;
  const statusChip: PassStatusChip | undefined =
    phase === "live"
      ? { label: liveCopy.chipLive, tone: "allow" }
      : phase === "upcoming"
        ? { label: liveCopy.chipUpcoming, tone: "neutral" }
        : phase === "ended"
          ? { label: liveCopy.chipEnded, tone: "neutral" }
          : undefined;

  return (
    <Screen>
      <HeaderBar
        title={pass ? passDisplayName(pass) : undefined}
        onBackPress={() => navigation.goBack()}
        rightSlot={
          statusChip ? (
            <StatusPill tone={statusChip.tone} label={statusChip.label} />
          ) : undefined
        }
      />
      {pass ? (
        <LiveBody
          pass={pass}
          isEnded={phase === "ended"}
          arrivals={arrivalsQuery.data ?? undefined}
          areArrivalsLoading={arrivalsQuery.isPending}
          arrivalsFailed={arrivalsQuery.isError && !arrivalsQuery.data}
          onRetryArrivalsPress={() => void arrivalsQuery.refetch()}
          refreshError={passQuery.error}
          dataUpdatedAt={passQuery.dataUpdatedAt}
          onRefreshPress={() => {
            void passQuery.refetch();
            void arrivalsQuery.refetch();
          }}
        />
      ) : isGone || passId === undefined ? (
        <View style={styles.gone}>
          <ErrorState title={liveCopy.notFoundTitle} />
          <Button
            label={copy.passes.detail.backToPasses}
            onPress={() => navigation.navigate("MainTabs", { screen: "Passes" })}
          />
        </View>
      ) : passQuery.isError ? (
        <LoadFailedState
          error={passQuery.error}
          onRetryPress={() => void passQuery.refetch()}
          isRetrying={passQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={liveCopy.loadingLabel}>
          <View style={styles.body}>
            <SkeletonHero height={300} />
            <SkeletonBlock height={76} shape="card" />
            <SkeletonListCard rowCount={4} />
          </View>
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface LiveBodyProps {
  pass: PassDetail;
  isEnded: boolean;
  arrivals: EventArrivals | undefined;
  areArrivalsLoading: boolean;
  arrivalsFailed: boolean;
  onRetryArrivalsPress: () => void;
  refreshError: unknown;
  dataUpdatedAt: number;
  onRefreshPress: () => void;
}

function LiveBody({
  pass,
  isEnded,
  arrivals,
  areArrivalsLoading,
  arrivalsFailed,
  onRetryArrivalsPress,
  refreshError,
  dataUpdatedAt,
  onRefreshPress,
}: LiveBodyProps) {
  const navigation = useTenantNavigation();
  const theme = useTheme();
  const isOnline = useIsOnline();
  const passHome = usePassHome();
  const canManagePasses = useCan("passes.manage");
  const passOptionsQuery = usePassOptions();
  const updatePass = useUpdatePass();
  const endPass = useEndPass();
  const [isEndSheetOpen, setEndSheetOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // The pass carries the limit this phone may have just raised; the
  // arrivals answer carries the newest count.
  const guestLimit = pass.event?.guestLimit ?? arrivals?.guestLimit ?? 0;
  const admittedCount = Math.max(
    arrivals?.admitted ?? 0,
    pass.event?.admittedCount ?? 0,
  );
  const guestsPerEvent = passOptionsQuery.data?.limits.guestsPerEvent;
  const estateName = pass.estateName || passHome.estateName;
  const isAtEstateCap =
    guestsPerEvent !== undefined && guestLimit >= guestsPerEvent;
  const isBusy = updatePass.isPending || endPass.isPending;
  const gateCode = passGateCode(pass);

  function raiseLimit() {
    setActionError(null);
    const raisedLimit =
      guestsPerEvent === undefined
        ? guestLimit + GUEST_LIMIT_STEP
        : Math.min(guestsPerEvent, guestLimit + GUEST_LIMIT_STEP);
    updatePass.mutate(
      {
        passId: pass.id,
        version: pass.version,
        changes: { event: { guestLimit: raisedLimit } },
      },
      {
        onError(thrownValue) {
          setActionError(passErrorMessage(toAppError(thrownValue), passHome));
        },
      },
    );
  }

  function end() {
    setActionError(null);
    endPass.mutate(pass.id, {
      onSuccess() {
        setEndSheetOpen(false);
        navigation.replace("PassCancelled", {
          passId: pass.id,
          variant: "event",
          gateCode,
        });
      },
      onError(thrownValue) {
        setEndSheetOpen(false);
        setActionError(passErrorMessage(toAppError(thrownValue), passHome));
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
      <HeroCard accessibilityLabel={liveCopy.cardLabel}>
        <View style={styles.hero}>
          <RingProgress
            fraction={guestLimit > 0 ? Math.min(1, admittedCount / guestLimit) : 0}
            diameter={RING_DIAMETER}
            tone="lime"
            accessibilityLabel={liveCopy.ringLabel(admittedCount, guestLimit)}
          >
            <AppText
              variant="largeTitle"
              style={{ fontFamily: theme.fonts.numeric.bold }}
            >
              {String(admittedCount)}
            </AppText>
            <AppText variant="meta" tone="secondary">
              {liveCopy.ofLimit(guestLimit)}
            </AppText>
          </RingProgress>
          <View style={styles.heroCode}>
            <AppText variant="meta" tone="secondary">
              {liveCopy.sharedCode}
            </AppText>
            <CodeText code={gateCode ?? copy.passes.noCode} />
            <AppText variant="bodySmall" tone="secondary">
              {liveCopy.untilTime(
                formatDayAndDate(pass.validFrom),
                compactTime(formatTime(pass.validUntil)),
              )}
            </AppText>
          </View>
        </View>
      </HeroCard>
      {pass.suspended && !isEnded ? (
        <Banner
          tone="check"
          icon="warning"
          message={copy.passes.detail.accessPaused(estateName)}
        />
      ) : null}
      {!isEnded && canManagePasses ? (
        <View style={styles.tilesBlock}>
          <View accessibilityLabel={liveCopy.actionsLabel} style={styles.tiles}>
            <ActionTile
              icon="people"
              label={liveCopy.plusFive}
              accessibilityLabel={liveCopy.plusFiveLabel}
              isLoading={updatePass.isPending}
              isDisabled={!isOnline || isBusy || isAtEstateCap}
              onPress={raiseLimit}
            />
            <ActionTile
              icon="share"
              label={liveCopy.share}
              isDisabled={isBusy}
              onPress={() =>
                navigation.navigate("PassShare", { passId: pass.id })
              }
            />
            <ActionTile
              icon="close"
              label={liveCopy.end}
              isDestructive
              isDisabled={!isOnline || isBusy}
              onPress={() => setEndSheetOpen(true)}
            />
          </View>
          {isAtEstateCap && estateName && guestsPerEvent !== undefined ? (
            <AppText variant="meta" tone="secondary">
              {liveCopy.atEstateCap(estateName, guestsPerEvent)}
            </AppText>
          ) : !isOnline ? (
            <AppText variant="meta" tone="secondary">
              {copy.common.needsInternet}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {actionError ? (
        <Banner tone="deny" announce="alert" message={actionError} />
      ) : null}
      <View style={styles.section}>
        <AppText variant="eyebrow" tone="secondary">
          {liveCopy.arrivals}
        </AppText>
        {arrivals && arrivals.arrivals.length > 0 ? (
          <ListCard accessibilityLabel={liveCopy.arrivals}>
            {arrivals.arrivals.map((arrival, position) => (
              <ListRow
                // The contract gives arrivals no identifier; newest is first.
                key={`${arrival.at}-${arrival.name}-${position}`}
                leading={
                  <Avatar
                    initials={initialsOf(arrival.name)}
                    tone="pink"
                    dimension="small"
                  />
                }
                title={liveCopy.arrivalName(arrival.name, arrival.partySize)}
                subtitle={
                  arrival.plate
                    ? liveCopy.arrivalWithPlate(arrival.gate, arrival.plate)
                    : liveCopy.arrivalOnFoot(arrival.gate)
                }
                trailing={
                  <AppText variant="meta" tone="secondary">
                    {formatTime(arrival.at)}
                  </AppText>
                }
              />
            ))}
          </ListCard>
        ) : areArrivalsLoading ? (
          <SkeletonGroup accessibilityLabel={liveCopy.loadingLabel}>
            <SkeletonListCard rowCount={3} />
          </SkeletonGroup>
        ) : arrivalsFailed ? (
          <ListCard>
            <ListRow
              title={liveCopy.arrivalsFailed}
              titleTone="secondary"
              onPress={onRetryArrivalsPress}
            />
          </ListCard>
        ) : (
          <AppText tone="secondary">{liveCopy.noArrivals}</AppText>
        )}
      </View>
      <ConfirmSheet
        isOpen={isEndSheetOpen}
        onClose={() => setEndSheetOpen(false)}
        title={liveCopy.endTitle}
        body={liveCopy.endBody}
        confirmLabel={liveCopy.endConfirm}
        cancelLabel={liveCopy.endCancel}
        onConfirm={end}
        isDestructive
        isConfirming={endPass.isPending}
      />
    </View>
  );
}

interface ActionTileProps {
  icon: IconName;
  label: string;
  accessibilityLabel?: string;
  isLoading?: boolean;
  isDisabled: boolean;
  isDestructive?: boolean;
  onPress: () => void;
}

/** One of the three action tiles under the event card. */
function ActionTile({
  icon,
  label,
  accessibilityLabel,
  isLoading = false,
  isDisabled,
  isDestructive = false,
  onPress,
}: ActionTileProps) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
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
      <Icon
        name={icon}
        size={22}
        color={
          isDestructive ? theme.colors.status.deny.solid : theme.colors.accent
        }
      />
      <AppText variant="label" tone={isDestructive ? "deny" : "primary"}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 16 },
  gone: { flex: 1, justifyContent: "center", gap: 16 },
  hero: { alignItems: "center", gap: 16 },
  heroCode: { alignItems: "center", gap: 2 },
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
  section: { gap: 10 },
});
