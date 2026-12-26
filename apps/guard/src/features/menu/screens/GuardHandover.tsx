// 98 · Hand over shift (GuardHandover.dc.html)
import { formatTime, formatTimeRange } from "@gatepass/core";
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  Icon,
  Screen,
  StatusPill,
  TextArea,
  useTheme,
} from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../i18n/en";
import { endShift } from "../../../services/gate/gateService";
import { requestSync } from "../../../services/sync/syncEngine";
import {
  useSyncStatus,
  useTrustedNow,
} from "../../../services/sync/useSyncStatus";
import { useDeviceStore } from "../../../state/deviceStore";
import { useGuardSessionStore } from "../../../state/guardSessionStore";
import { GuardAvatar, guardInitials } from "../../../ui/GuardAvatar";
import { GuardIcon } from "../../../ui/GuardIcon";
import { IconRow, iconRowToneColor } from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { useGateCounts } from "../../scan/hooks/useGateCounts";
import { usePlatformShiftTotals } from "../hooks/usePlatformShiftTotals";
import { findNextGuard, findOwnNextShiftStart } from "../model/shiftRoster";

const NOTE_MAXIMUM_LENGTH = 300;
const CLOCK_REFRESH_MILLISECONDS = 20_000;

/**
 * The end of a shift: what happened, who is still inside, what has not
 * uploaded yet, and a note for the next guard. Ending the shift never
 * waits for signal: the handover is saved on the phone and uploads later.
 */
export function GuardHandover() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const gate = useDeviceStore((device) => device.gate);
  const session = useGuardSessionStore((store) => store.session);
  const syncStatus = useSyncStatus();
  const nowMilliseconds = useTrustedNow(CLOCK_REFRESH_MILLISECONDS);
  const { counters, insideCount } = useGateCounts();
  const platformTotals = usePlatformShiftTotals(syncStatus.pendingCount === 0);
  const [note, setNote] = useState("");
  const [isEnding, setIsEnding] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [nextGuard] = useState(() =>
    session === null || gate === null
      ? null
      : findNextGuard(
          session.guardId,
          gate.name,
          session.rosteredEnd === null
            ? nowMilliseconds
            : Date.parse(session.rosteredEnd),
        ),
  );

  const startedAt = session?.startedAt ?? session?.signedInAt ?? null;
  const syncTime =
    syncStatus.lastSyncAtMilliseconds === null
      ? null
      : formatTime(syncStatus.lastSyncAtMilliseconds);

  async function handleEndShift() {
    if (session === null) {
      return;
    }
    setIsConfirmOpen(false);
    setIsEnding(true);
    setHasFailed(false);
    const summary = await endShift({
      note: note.trim(),
      nextGuard:
        nextGuard === null
          ? null
          : { id: nextGuard.id, firstName: nextGuard.firstName },
      nextShiftStartsAt: findOwnNextShiftStart(
        session.guardId,
        nowMilliseconds,
      ),
    });
    setIsEnding(false);
    if (summary === null) {
      setHasFailed(true);
      return;
    }
    navigation.replace("GuardShiftEnded", { summary });
  }

  function handleEndPress() {
    if (nextGuard !== null && !nextGuard.hasArrived) {
      setIsConfirmOpen(true);
    } else {
      void handleEndShift();
    }
  }

  async function handleSyncNow() {
    setIsSyncing(true);
    await requestSync("userRequest");
    setIsSyncing(false);
  }

  // One source with 99 · Shift ended: once everything is uploaded the
  // platform's count of the shift is shown; until then, and with no signal,
  // the phone's own.
  const shownCounts = platformTotals ?? counters;
  const totals = [
    { label: copy.handover.checkedIn, value: shownCounts.entries },
    { label: copy.handover.checkedOut, value: shownCounts.exits },
    { label: copy.handover.turnedAway, value: shownCounts.denied },
    { label: copy.handover.incidents, value: shownCounts.incidents },
  ];

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button
          variant="destructive"
          label={copy.handover.endMyShift}
          isLoading={isEnding}
          onPress={handleEndPress}
        />
      }
    >
      <ScreenHeader
        onBackPress={() => navigation.goBack()}
        backLabel={copy.common.back}
        title={copy.handover.title}
      />
      <View
        style={[
          styles.summary,
          {
            borderRadius: theme.radii.card,
            backgroundColor: guardDarkColors.background.card,
            borderColor: guardDarkColors.border.subtle,
          },
        ]}
      >
        <AppText variant="bodySmall" tone="secondary">
          {copy.handover.yourShift(
            startedAt === null
              ? formatTime(nowMilliseconds)
              : formatTimeRange(startedAt, nowMilliseconds),
          )}
        </AppText>
        <View style={styles.totals}>
          {totals.map((total) => (
            <View
              key={total.label}
              accessible
              accessibilityLabel={`${total.label}: ${total.value}`}
              style={styles.total}
            >
              <AppText
                style={{
                  fontFamily: theme.fonts.numeric.bold,
                  fontVariant: ["tabular-nums"],
                  fontSize: theme.fontSizes.heading,
                }}
              >
                {String(total.value)}
              </AppText>
              <AppText variant="meta" tone="secondary">
                {total.label}
              </AppText>
            </View>
          ))}
        </View>
      </View>

      <ListCard>
        <IconRow
          icon={
            <GuardIcon
              name="people"
              size={20}
              color={iconRowToneColor("green")}
            />
          }
          title={copy.handover.stillInside(insideCount)}
          subtitle={copy.handover.passedOn}
          onPress={() => navigation.navigate("GuardOnSite")}
        />
        {syncStatus.pendingCount === 0 ? (
          <IconRow
            hasDivider
            icon={
              <Icon name="check" size={20} color={iconRowToneColor("green")} />
            }
            title={copy.handover.allUploaded}
            subtitle={copy.handover.synced(syncTime)}
            trailing={<StatusPill tone="allow" label={copy.handover.done} />}
          />
        ) : (
          <IconRow
            hasDivider
            tone="amber"
            icon={
              <Icon name="upload" size={20} color={iconRowToneColor("amber")} />
            }
            title={copy.handover.waitingToUpload(syncStatus.pendingCount)}
            subtitle={copy.handover.willUpload}
            trailing={<StatusPill tone="check" label={copy.handover.waiting} />}
          />
        )}
      </ListCard>
      {syncStatus.pendingCount > 0 ? (
        <Button
          variant="secondary"
          dimension="medium"
          label={copy.handover.trySyncNow}
          isLoading={isSyncing}
          onPress={() => void handleSyncNow()}
        />
      ) : null}

      <TextArea
        label={copy.handover.noteLabel}
        value={note}
        onChangeText={setNote}
        maximumLength={NOTE_MAXIMUM_LENGTH}
      />

      <ListCard style={styles.nextGuard}>
        {nextGuard === null ? (
          <View style={styles.nextGuardText}>
            <AppText weight="semiBold">{copy.handover.noOneNext}</AppText>
            <AppText variant="bodySmall" tone="secondary">
              {copy.handover.officeTold}
            </AppText>
          </View>
        ) : (
          <>
            <GuardAvatar
              initials={guardInitials(nextGuard.firstName)}
              tone={nextGuard.hasArrived ? "green" : "grey"}
            />
            <View style={styles.nextGuardText}>
              <AppText variant="meta" tone="secondary">
                {copy.handover.nextGuard}
              </AppText>
              <AppText weight="semiBold">
                {`${nextGuard.firstName} ${nextGuard.lastName}`}
              </AppText>
              <AppText variant="bodySmall" tone="secondary">
                {copy.handover.nextShift(
                  nextGuard.shift.templateName,
                  formatTimeRange(
                    nextGuard.shift.startsAt,
                    nextGuard.shift.endsAt,
                  ),
                )}
              </AppText>
            </View>
            <StatusPill
              tone={nextGuard.hasArrived ? "allow" : "neutral"}
              label={
                nextGuard.hasArrived
                  ? copy.handover.arrived
                  : copy.handover.notHereYet
              }
            />
          </>
        )}
      </ListCard>

      {hasFailed ? (
        <Banner tone="deny" announce="alert" message={copy.pass.couldNotSave} />
      ) : null}

      <BottomSheet
        isOpen={isConfirmOpen}
        onClose={() => setIsConfirmOpen(false)}
        title={
          nextGuard === null
            ? copy.handover.endMyShift
            : copy.handover.confirmNotArrived(nextGuard.firstName)
        }
      >
        <View style={styles.confirm}>
          <Button
            variant="destructive"
            label={copy.handover.confirmEnd}
            onPress={() => void handleEndShift()}
          />
          <Button
            variant="secondary"
            label={copy.handover.confirmStay}
            onPress={() => setIsConfirmOpen(false)}
          />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 8, paddingBottom: 24, gap: 14 },
  summary: { padding: 16, gap: 12, borderWidth: 1 },
  totals: { flexDirection: "row", gap: 8 },
  total: { flex: 1, gap: 2 },
  nextGuard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  nextGuardText: { flex: 1, gap: 2 },
  confirm: { gap: 10 },
});
