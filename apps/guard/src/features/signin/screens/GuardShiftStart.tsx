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
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import { gateCache } from "../../../data/repositories/gateCacheRepository";
import { handoverRepository } from "../../../data/repositories/handoverRepository";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { trustedNow } from "../../../services/clock/trustedClock";
import { visitPurposeLabel } from "../../../services/gate/gateService";
import {
  beginShift,
  signOutGuard,
} from "../../../services/session/guardSession";
import {
  useSyncStatus,
  useTrustedNow,
} from "../../../services/sync/useSyncStatus";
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
  /** "night", for the eyebrow. */
  shiftName: string | null;
  /** "Plumber · House 7, Dispatch · House 21, Guest · House 4" */
  visitorsLine: string | null;
  /** "Denied entry · unknown car · 2:40 am" */
  incidentsLine: string | null;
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
  const syncStatus = useSyncStatus();
  const nowMilliseconds = useTrustedNow();
  const cachedValidPassCount = useLiveQuery(
    ["passes", "units"],
    () => gateCache.countValid(nowMilliseconds),
    [nowMilliseconds],
  );
  const briefingQuery = useShiftBriefing(session?.guardId ?? null);
  const [isBeginning, setIsBeginning] = useState(false);
  const [message, setMessage] = useState<string | undefined>(undefined);

  const briefing = briefingQuery.data ?? null;
  const isLoading = briefingQuery.isPending && session !== null;

  const cachedHandover = useMemo(
    () => (deviceGate ? handoverRepository.latestForGate(deviceGate.id) : null),
    [deviceGate],
  );

  const insideVisits = useMemo(() => gateCache.visitsInside(), []);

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

  function handleCallPress() {
    navigation.navigate("GuardCalling", { target: "ESTATE_OFFICE" });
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
        // "Night shift" → "night", for "Handover from Bayo · night shift".
        shiftName:
          briefing.handover.previousShiftName
            ?.replace(/\s*shift$/i, "")
            .trim() || null,
        visitorsLine:
          (briefing.handover.visitors ?? [])
            .map((visitor) => {
              // A visit this phone holds is named the way its own lists
              // name it ("Artisan" for a walk-in); the platform only knows
              // the category ("Visitor").
              const storedVisit = insideVisits.find(
                (visit) => visit.id === visitor.visitId,
              );
              return copy.shiftStart.visitorInside(
                storedVisit
                  ? visitPurposeLabel(storedVisit)
                  : (visitor.label ?? visitor.visitorName),
                visitor.unitLabel ?? null,
              );
            })
            .join(", ") || null,
        incidentsLine:
          (briefing.handover.incidents ?? [])
            .map((incident) =>
              copy.shiftStart.incidentLine(
                incident.title,
                incident.detail ?? null,
                formatTime(incident.at),
              ),
            )
            .join("\n") || null,
      }
    : cachedHandover
      ? {
          fromGuardFirstName: cachedHandover.fromGuardFirstName,
          note: cachedHandover.note,
          visitorsInside: cachedHandover.visitorsInside,
          incidents: cachedHandover.incidents,
          shiftName: null,
          // With no signal the names come from this phone's own list.
          visitorsLine:
            insideVisits
              .map((visit) =>
                copy.shiftStart.visitorInside(
                  visitPurposeLabel(visit),
                  visit.unitLabel,
                ),
              )
              .join(", ") || null,
          incidentsLine: null,
        }
      : null;
  const supervisor = briefing?.assignment.supervisor ?? null;
  const hasHandover =
    handover !== null &&
    (handover.fromGuardFirstName !== null ||
      handover.note !== null ||
      handover.visitorsInside > 0 ||
      handover.incidents > 0);

  // The same status as the chips on 70, 74, 88 and 95 (GRD-172); the count
  // is the platform's when it answered, else the phone's own.
  const syncedTime =
    syncStatus.lastSyncAtMilliseconds === null
      ? null
      : formatTime(syncStatus.lastSyncAtMilliseconds);
  const validPassCount = briefing?.cache.validPasses ?? cachedValidPassCount;
  const isPassListReady = syncStatus.kind === "synced";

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
            {briefing?.assignment.setBy
              ? copy.shiftStart.setByName(briefing.assignment.setBy)
              : estate
                ? copy.shiftStart.setBy(estate.name)
                : ""}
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
            style={{
              fontFamily: theme.fonts.numeric.semiBold,
              fontVariant: ["tabular-nums"],
            }}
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
        {supervisor ? (
          <View
            style={[
              styles.supervisor,
              { borderTopColor: guardDarkColors.border.subtle },
            ]}
          >
            <GuardIcon
              name="person"
              size={theme.sizes.iconSmall}
              color={guardDarkColors.text.secondary}
            />
            <AppText
              variant="bodySmall"
              tone="secondary"
              style={styles.flexible}
            >
              {copy.shiftStart.supervisor(
                supervisor.name,
                supervisor.phoneMasked,
              )}
            </AppText>
          </View>
        ) : null}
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
            onPress={handleCallPress}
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
                    handover.shiftName,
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
                    subtitle={
                      handover.visitorsInside > 0
                        ? (handover.visitorsLine ?? undefined)
                        : undefined
                    }
                    {...(handover.visitorsInside > 0
                      ? { onPress: () => navigation.navigate("GuardOnSite") }
                      : {})}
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
                        handover.shiftName,
                      )}
                      subtitle={handover.incidentsLine ?? undefined}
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
                      : syncStatus.kind === "syncing"
                        ? copy.shiftStart.syncing
                        : copy.shiftStart.offline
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
  supervisor: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  note: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  group: { gap: 10 },
  loading: { marginVertical: 32 },
  spacer: { flex: 1, minHeight: 8 },
});
