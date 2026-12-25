// 73 · Start shift (GuardShiftStart.dc.html)
import {
  AppText,
  Button,
  Icon,
  Screen,
  StatusPill,
  useTheme,
} from "@gatepass/mobile-ui";
import { formatDayAndDate, formatTime, formatTimeRange } from "@gatepass/core";
import { guardDarkColors } from "@gatepass/tokens";
import { useNavigation } from "@react-navigation/native";
import { useMemo, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import { goToSignIn } from "../../../app/navigation/transitions";
import { handoverRepository } from "../../../data/repositories/handoverRepository";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { trustedNow } from "../../../services/clock/trustedClock";
import {
  beginShift,
  signOutGuard,
} from "../../../services/session/guardSession";
import { openDialler } from "../../../services/telephony/dial";
import { useDeviceStore } from "../../../state/deviceStore";
import { useGuardSessionStore } from "../../../state/guardSessionStore";
import { Eyebrow } from "../../../ui/Eyebrow";
import { GuardIcon } from "../../../ui/GuardIcon";
import { IconRow, iconRowToneColor } from "../../../ui/IconRow";
import { ListCard } from "../../../ui/ListCard";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { useShiftBriefing } from "../hooks/useShiftBriefing";

interface HandoverSummary {
  fromGuardFirstName: string | null;
  note: string | null;
  visitorsInside: number;
  incidents: number;
}

const GATE_NAME_FONT_SIZE = 28;

/**
 * The briefing between the PIN and the scanner: today's assignment, the
 * handover from the previous guard and whether the pass list is ready.
 * Online it shows `GET /guard/shift/current`; with no signal it shows the
 * rostered shift and the last synced handover, and the shift can still begin.
 *
 * "Begin shift" is the shift-start event; the PIN alone does not start it.
 * Back signs the guard out again and returns to the PIN screen.
 */
export function GuardShiftStart() {
  const theme = useTheme();
  const navigation = useNavigation<GuardStackNavigation>();
  const session = useGuardSessionStore((store) => store.session);
  const estate = useDeviceStore((device) => device.estate);
  const deviceGate = useDeviceStore((device) => device.gate);
  const lastSyncAt = useDeviceStore((device) => device.lastSyncAt);
  const briefingQuery = useShiftBriefing(session?.guardId ?? null);
  const [isBeginning, setIsBeginning] = useState(false);
  const [message, setMessage] = useState<string | undefined>(undefined);

  const briefing = briefingQuery.data ?? null;
  const isLoading = briefingQuery.isPending && session !== null;
  const isOffline = !isLoading && briefing === null;

  const cachedHandover = useMemo(
    () => (deviceGate ? handoverRepository.latestForGate(deviceGate.id) : null),
    [deviceGate],
  );

  async function handleBackPress() {
    const guardId = session?.guardId;
    await signOutGuard();
    if (navigation.getState().routeNames.includes("GuardLoginPin") && guardId) {
      navigation.reset({
        index: 1,
        routes: [
          { name: "GuardLogin" },
          { name: "GuardLoginPin", params: { guardId } },
        ],
      });
    } else {
      goToSignIn(navigation);
    }
  }
  useHardwareBack(() => void handleBackPress());

  async function handleCallPress() {
    const officePhone = estate?.officePhone ?? null;
    const hasOpened = officePhone !== null && (await openDialler(officePhone));
    setMessage(hasOpened ? undefined : copy.common.cannotOpenDialler);
  }

  async function handleBeginPress() {
    setIsBeginning(true);
    setMessage(undefined);
    try {
      // The app state turns `onShift`, which swaps in the shift stack.
      await beginShift();
    } catch {
      setMessage(copy.common.somethingWentWrong);
      setIsBeginning(false);
    }
  }

  // Assignment: the platform's answer, otherwise the roster on the phone.
  const gateName = briefing?.assignment.gate.name ?? deviceGate?.name ?? "";
  const gateDescriptor =
    briefing?.assignment.gate.descriptor ?? deviceGate?.descriptor ?? null;
  const startsAt = briefing?.assignment.startsAt ?? session?.rosteredStart;
  const endsAt = briefing?.assignment.endsAt ?? session?.rosteredEnd;
  const isRostered = briefing
    ? briefing.assignment.shiftId !== undefined
    : Boolean(session?.isRostered);

  const handover: HandoverSummary | null = briefing
    ? {
        fromGuardFirstName: briefing.handover.fromGuard ?? null,
        note: briefing.handover.note ?? null,
        visitorsInside: briefing.handover.visitorsInside,
        incidents: briefing.handover.incidentsLastNight,
      }
    : cachedHandover
      ? {
          fromGuardFirstName: cachedHandover.fromGuardFirstName,
          note: cachedHandover.note,
          visitorsInside: cachedHandover.visitorsInside,
          incidents: cachedHandover.incidents,
        }
      : null;
  const hasHandover =
    handover !== null &&
    (handover.fromGuardFirstName !== null ||
      handover.note !== null ||
      handover.visitorsInside > 0 ||
      handover.incidents > 0);

  const syncedAt = briefing?.cache.lastSyncAt ?? lastSyncAt;
  const syncedTime = syncedAt ? formatTime(syncedAt) : null;
  const validPassCount = briefing?.cache.validPasses ?? null;
  const isPassListReady =
    briefing !== null && briefing.cache.lastSyncAt !== null;

  return (
    <Screen contentStyle={styles.content}>
      <ScreenHeader
        backLabel={copy.common.back}
        onBackPress={() => void handleBackPress()}
        title={copy.shiftStart.heading}
      />

      <ListCard style={styles.assignmentCard}>
        <View style={styles.assignmentTop}>
          <AppText
            variant="label"
            weight="medium"
            tone="secondary"
            style={styles.flexible}
          >
            {estate ? copy.shiftStart.setBy(estate.name) : ""}
          </AppText>
          <StatusPill tone="allow" label={formatDayAndDate(trustedNow())} />
        </View>
        <View>
          <AppText
            weight="extraBold"
            style={{
              fontSize: GATE_NAME_FONT_SIZE,
              lineHeight: GATE_NAME_FONT_SIZE + 6,
            }}
          >
            {gateName}
          </AppText>
          {gateDescriptor ? (
            <AppText tone="secondary">{gateDescriptor}</AppText>
          ) : null}
        </View>
        {isRostered && startsAt && endsAt ? (
          <AppText
            variant="bodyLarge"
            weight="bold"
            style={{ fontFamily: theme.fonts.numeric.semiBold }}
          >
            {formatTimeRange(startsAt, endsAt)}
          </AppText>
        ) : isLoading ? null : (
          <View>
            <AppText variant="bodyLarge" weight="bold" tone="check">
              {copy.shiftStart.unrosteredTitle}
            </AppText>
            <AppText variant="label" weight="medium" tone="secondary">
              {copy.shiftStart.unrosteredBody(gateName)}
            </AppText>
          </View>
        )}
      </ListCard>

      <View style={styles.note}>
        <Icon
          name="lock"
          size={theme.sizes.iconSmall}
          color={guardDarkColors.text.secondary}
        />
        <AppText variant="bodySmall" tone="secondary" style={styles.flexible}>
          {copy.shiftStart.officeNoteLead}
          <AppText
            variant="bodySmall"
            weight="bold"
            tone="accent"
            accessibilityRole="link"
            onPress={() => void handleCallPress()}
            suppressHighlighting
          >
            {copy.shiftStart.officeNoteLink}
          </AppText>
          {copy.shiftStart.officeNoteTail}
        </AppText>
      </View>

      {isLoading ? (
        <ActivityIndicator
          size="large"
          color={guardDarkColors.brand.green}
          style={styles.loading}
        />
      ) : (
        <>
          <View style={styles.group}>
            <Eyebrow>
              {handover?.fromGuardFirstName
                ? copy.shiftStart.handoverEyebrow(
                    handover.fromGuardFirstName,
                    null,
                  )
                : copy.shiftStart.handoverEyebrowNone}
            </Eyebrow>
            <ListCard>
              {hasHandover && handover ? (
                <>
                  <IconRow
                    tone="green"
                    icon={
                      <GuardIcon
                        name="people"
                        color={iconRowToneColor("green")}
                      />
                    }
                    title={
                      handover.visitorsInside > 0
                        ? copy.shiftStart.visitorsInside(
                            handover.visitorsInside,
                          )
                        : copy.shiftStart.noVisitorsInside
                    }
                  />
                  {handover.note ? (
                    <IconRow
                      hasDivider
                      tone="amber"
                      icon={
                        <Icon name="chat" color={iconRowToneColor("amber")} />
                      }
                      title={
                        handover.fromGuardFirstName
                          ? copy.shiftStart.noteFrom(
                              handover.fromGuardFirstName,
                            )
                          : copy.shiftStart.handoverEyebrowNone
                      }
                      subtitle={copy.shiftStart.quotedNote(handover.note)}
                    />
                  ) : null}
                  {handover.incidents > 0 ? (
                    <IconRow
                      hasDivider
                      tone="red"
                      icon={
                        <Icon name="warning" color={iconRowToneColor("red")} />
                      }
                      title={copy.shiftStart.incidentsLastNight(
                        handover.incidents,
                      )}
                    />
                  ) : null}
                </>
              ) : (
                <IconRow
                  tone="grey"
                  icon={<Icon name="chat" color={iconRowToneColor("grey")} />}
                  title={copy.shiftStart.noHandoverTitle}
                  subtitle={copy.shiftStart.noHandoverBody}
                />
              )}
            </ListCard>
          </View>

          {briefing && briefing.announcements.length > 0 ? (
            <View style={styles.group}>
              <Eyebrow>{copy.shiftStart.announcementsEyebrow}</Eyebrow>
              <ListCard>
                {briefing.announcements.map(
                  (announcement, announcementPosition) => (
                    <IconRow
                      key={announcement.id}
                      hasDivider={announcementPosition > 0}
                      tone="grey"
                      icon={
                        <Icon name="bell" color={iconRowToneColor("grey")} />
                      }
                      title={announcement.title}
                      subtitle={announcement.body}
                    />
                  ),
                )}
              </ListCard>
            </View>
          ) : null}

          <ListCard>
            <IconRow
              tone={isPassListReady ? "green" : "amber"}
              icon={
                <Icon
                  name={isPassListReady ? "check" : "warning"}
                  color={iconRowToneColor(isPassListReady ? "green" : "amber")}
                />
              }
              title={
                isPassListReady
                  ? copy.shiftStart.passListReady
                  : copy.shiftStart.passListStale
              }
              subtitle={
                (isPassListReady
                  ? copy.shiftStart.passListDetail(validPassCount, syncedTime)
                  : copy.shiftStart.passListStaleDetail(
                      validPassCount,
                      syncedTime,
                    )) || undefined
              }
              trailing={
                <StatusPill
                  tone={isPassListReady ? "allow" : "check"}
                  label={
                    isPassListReady
                      ? copy.shiftStart.ready
                      : isOffline
                        ? copy.shiftStart.offline
                        : copy.shiftStart.syncing
                  }
                />
              }
            />
          </ListCard>
        </>
      )}

      <View style={styles.spacer} />
      {message ? (
        <AppText
          variant="label"
          tone="check"
          align="center"
          accessibilityLiveRegion="polite"
        >
          {message}
        </AppText>
      ) : null}
      <Button
        label={copy.shiftStart.beginShift}
        onPress={() => void handleBeginPress()}
        disabled={isLoading || session === null}
        isLoading={isBeginning}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 28 },
  assignmentCard: { padding: 16, gap: 12 },
  assignmentTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  flexible: { flex: 1 },
  note: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  group: { gap: 10 },
  loading: { marginVertical: 32 },
  spacer: { flex: 1, minHeight: 8 },
});
