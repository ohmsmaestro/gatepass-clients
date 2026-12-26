// 84 · Visitor without a pass (GuardWalkIn.dc.html)
import { firstNameOf, formatTime } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Icon,
  Screen,
  StatusPill,
  TextField,
  initialsOf,
  useToast,
} from "@gatepass/mobile-ui";
import { guardDarkColors } from "@gatepass/tokens";
import {
  useIsFocused,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import {
  askToConfirm,
  openCaptureSheet,
  openPlateSheet,
} from "../../../app/navigation/sheets";
import { useLiveQuery } from "../../../data/db/useLiveQuery";
import type { UnitHousehold } from "../../../data/repositories/gateDesk";
import { gateDesk } from "../../../data/repositories/gateDeskRepository";
import {
  INITIAL_WALK_IN_STATE,
  type WalkInIdType,
  type WalkInPurpose,
  type WalkInServerStatus,
  defaultWalkInTimes,
  isWithinQuietHours,
  minutesOfLocalTime,
  walkInCountdown,
  walkInFormProblems,
  walkInMode,
  walkInReducer,
} from "../../../domain/walkin/walkInFlow";
import type { WatchlistMatch } from "../../../domain/watchlist/watchlist";
import { copy } from "../../../i18n/en";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { trustedNow } from "../../../services/clock/trustedClock";
import { ESTATE_UTC_OFFSET_MINUTES } from "../../../services/gate/gateService";
import { fileUri } from "../../../services/media/mediaService";
import { canCallWithoutData } from "../../../services/telephony/callService";
import {
  admitWalkIn,
  cancelWalkIn,
  checkWalkInWatchlist,
  createWalkInId,
  discardWalkIn,
  hostFirstNameOf,
  markWalkInOffline,
  recordWalkInCallOutcome,
  refreshWalkIn,
  saveWalkInDraft,
  sendWalkInRequest,
  turnAwayWalkIn,
} from "../../../services/walkin/walkInService";
import { useDeviceStore } from "../../../state/deviceStore";
import { useRealtimeStore } from "../../../state/realtimeStore";
import { GuardAvatar } from "../../../ui/GuardAvatar";
import { ListCard } from "../../../ui/ListCard";
import { RadioTileGrid } from "../../../ui/RadioTileGrid";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { SearchField } from "../../../ui/SearchField";
import { WalkInApproved } from "../components/WalkInApproved";
import { WalkInWaiting } from "../components/WalkInWaiting";
import { WatchlistBlock } from "../components/WatchlistBlock";

const PURPOSES: readonly WalkInPurpose[] = [
  "VISITOR",
  "DELIVERY",
  "ARTISAN",
  "DRIVER",
];
const PHOTO_SLOT_EDGE = 60;
const DRAFT_SAVE_DELAY_MILLISECONDS = 400;
/** The poll behind the waiting state: slower while realtime is connected. */
const POLL_WITH_REALTIME_MILLISECONDS = 15_000;
const POLL_WITHOUT_REALTIME_MILLISECONDS = 5_000;
const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_DAY = 1_440;

interface FormPhoto {
  mediaId: string;
  capturedAtMilliseconds: number;
  uri: string;
}

/** Minutes after midnight at the estate, for the quiet-hours rule. */
function estateMinutesOfDay(nowMilliseconds: number): number {
  const estateMinutes =
    Math.floor(nowMilliseconds / MILLISECONDS_PER_MINUTE) +
    ESTATE_UTC_OFFSET_MINUTES;
  return (
    ((estateMinutes % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY
  );
}

/**
 * A visitor with no pass: the form (state A), the wait for the resident's
 * answer (state B) and the approved Allow screen, in one route as in the
 * design file.
 *
 * Asking needs signal. With none the button becomes "Call the resident"
 * (the voice bridge) or "Call the estate office", and the guard records
 * what was said on 85; the outcome is queued. Where the estate does not ask
 * residents about walk-ins the button is "Let in and tell the resident",
 * except in quiet hours. A paused household can only be referred to the
 * estate office. The form is saved as it is typed and survives an app kill.
 */
export function GuardWalkIn() {
  const navigation = useNavigation<GuardStackNavigation>();
  const route = useRoute<GuardRouteProp<"GuardWalkIn">>();
  const showToast = useToast();
  const gate = useDeviceStore((device) => device.gate);
  const estate = useDeviceStore((device) => device.estate);
  const connectivity = useDeviceStore((device) => device.connectivity);
  const isRealtimeConnected = useRealtimeStore((store) => store.isConnected);

  // What the form starts from: an open request, the draft that was left,
  // or the pass that "Treat as no pass" came from.
  const [initial] = useState(() => {
    const requestedId = route.params?.walkInId;
    const stored =
      requestedId !== undefined
        ? gateDesk.walkIn(requestedId)
        : route.params?.prefill === undefined
          ? gateDesk.walkInDraft()
          : null;
    const prefill = route.params?.prefill;
    // A request nobody answered in time cannot be asked again under its
    // own id: its details start a new form.
    const hasRunOut =
      stored !== null &&
      (stored.status === "NO_ANSWER" ||
        (stored.status !== "DRAFT" &&
          stored.status !== "APPROVED" &&
          stored.expiresAtMilliseconds !== null &&
          trustedNow() >= stored.expiresAtMilliseconds));
    const unitId = stored?.unitId ?? prefill?.unitId ?? null;
    const photoMedia =
      stored?.photoMediaId == null ? null : gateDesk.media(stored.photoMediaId);
    return {
      walkInId: hasRunOut ? null : (stored?.id ?? null),
      unit: unitId === null ? null : gateDesk.household(unitId),
      visitorName: stored?.visitorName ?? prefill?.visitorName ?? "",
      purpose: stored?.purpose ?? null,
      idType: stored?.idType ?? null,
      photo:
        photoMedia === null || photoMedia.state === "PURGED"
          ? null
          : {
              mediaId: photoMedia.id,
              capturedAtMilliseconds: photoMedia.capturedAtMilliseconds,
              uri: fileUri(photoMedia.localPath),
            },
    };
  });

  const [walkInId, setWalkInId] = useState<string | null>(initial.walkInId);
  const [unit, setUnit] = useState<UnitHousehold | null>(initial.unit);
  const [searchText, setSearchText] = useState("");
  const [visitorName, setVisitorName] = useState(initial.visitorName);
  const [purpose, setPurpose] = useState<WalkInPurpose | null>(initial.purpose);
  const [idType, setIdType] = useState<WalkInIdType | null>(initial.idType);
  const [photo, setPhoto] = useState<FormPhoto | null>(initial.photo);
  const [plate, setPlate] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [hasNoSignal, setHasNoSignal] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<
    "name" | "photo" | "idType" | "paused" | null
  >(null);
  const [watchlistMatch, setWatchlistMatch] = useState<WatchlistMatch | null>(
    null,
  );
  const [hasResidentCleared, setHasResidentCleared] = useState(false);
  const [canCallResident, setCanCallResident] = useState(false);
  const [nowMilliseconds, setNowMilliseconds] = useState(trustedNow);
  const [state, dispatch] = useReducer(walkInReducer, INITIAL_WALK_IN_STATE);

  const rules = useLiveQuery(["rules"], () => gateDesk.visitorRules());
  const stored = useLiveQuery(
    ["walk_in_requests"],
    () => (walkInId === null ? null : gateDesk.walkIn(walkInId)),
    [walkInId],
  );
  const matchingUnits = useMemo(
    () => (unit === null ? gateDesk.searchUnits(searchText) : []),
    [unit, searchText],
  );

  const hostFirstName = hostFirstNameOf(unit) ?? copy.pass.host;
  const trimmedName = visitorName.trim();
  const visitorFirstName = firstNameOf(trimmedName);
  const purposeLabel = purpose === null ? "" : copy.walkIn.purposes[purpose];
  const isQuietHours = isWithinQuietHours(
    estateMinutesOfDay(nowMilliseconds),
    minutesOfLocalTime(rules.quietFrom),
    minutesOfLocalTime(rules.quietTo),
  );
  const mode = walkInMode({
    isOnline: connectivity !== "offline" && !hasNoSignal,
    isAccessPaused: unit?.isAccessPaused ?? false,
    shouldAskResident: rules.shouldAskResident,
    isQuietHours,
  });
  const formProblems = walkInFormProblems(
    {
      unitId: unit?.id ?? null,
      visitorName,
      purpose,
      hasPhoto: photo !== null,
      idType,
    },
    rules,
  );
  const hasIdChips = rules.isIdRequired && rules.acceptedIdTypes.length > 0;

  // The request row drives the screen: whatever the platform, realtime or
  // the calling screen wrote there is fed to the reducer.
  const storedStatus = stored?.status ?? null;
  const hasFedOpenRequest = useRef(false);
  useEffect(() => {
    if (stored === null || storedStatus === null || storedStatus === "DRAFT") {
      return;
    }
    const requestedAt = stored.requestedAtMilliseconds ?? trustedNow();
    const fallbackTimes = defaultWalkInTimes(requestedAt);
    const times = {
      requestedAtMilliseconds: requestedAt,
      callAtMilliseconds:
        stored.callAtMilliseconds ?? fallbackTimes.callAtMilliseconds,
      householdAtMilliseconds:
        stored.householdAtMilliseconds ?? fallbackTimes.householdAtMilliseconds,
      expiresAtMilliseconds:
        stored.expiresAtMilliseconds ?? fallbackTimes.expiresAtMilliseconds,
    };
    if (!hasFedOpenRequest.current) {
      hasFedOpenRequest.current = true;
      dispatch({ type: "REQUEST_SENT", requestId: stored.id, times });
    }
    dispatch({
      type: "SERVER_STATUS",
      status: storedStatus as WalkInServerStatus,
      decidedByFirstName: stored.decidedByFirstName,
      decidedVia: stored.decidedVia,
      times,
    });
    // The row's fields are read at the moment its status changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedStatus, stored?.expiresAtMilliseconds, stored?.callAtMilliseconds]);

  // The countdown: one tick a second on the monotonic clock.
  useEffect(() => {
    if (state.phase !== "waiting") {
      return;
    }
    const startedAt = { trusted: trustedNow(), monotonic: performance.now() };
    const timer = setInterval(() => {
      const now = startedAt.trusted + (performance.now() - startedAt.monotonic);
      setNowMilliseconds(now);
      dispatch({ type: "TICK", nowMilliseconds: now });
    }, 1_000);
    return () => clearInterval(timer);
  }, [state.phase]);

  // The poll: realtime's `walkin.updated` usually gets there first.
  useEffect(() => {
    if (state.phase !== "waiting" || walkInId === null) {
      return;
    }
    const timer = setInterval(
      () => void refreshWalkIn(walkInId),
      isRealtimeConnected
        ? POLL_WITH_REALTIME_MILLISECONDS
        : POLL_WITHOUT_REALTIME_MILLISECONDS,
    );
    return () => clearInterval(timer);
  }, [state.phase, walkInId, isRealtimeConnected]);

  useEffect(() => {
    let isCurrent = true;
    void canCallWithoutData(unit?.id ?? null).then((canCall) => {
      if (isCurrent) {
        setCanCallResident(canCall);
      }
    });
    return () => {
      isCurrent = false;
    };
  }, [unit?.id]);

  // The draft follows the form, so an app kill loses nothing (GRD-155).
  const isForm = state.phase === "form";
  const hasFormContent =
    unit !== null ||
    trimmedName !== "" ||
    photo !== null ||
    purpose !== null ||
    idType !== null;
  useEffect(() => {
    if (!isForm || !hasFormContent) {
      return;
    }
    const timer = setTimeout(() => {
      void (async () => {
        const draftId = walkInId ?? (await createWalkInId());
        await saveWalkInDraft({
          id: draftId,
          unit,
          visitorName,
          purpose,
          idType,
          photoMediaId: photo?.mediaId ?? null,
        });
        if (walkInId === null) {
          setWalkInId(draftId);
        }
      })();
    }, DRAFT_SAVE_DELAY_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [
    isForm,
    hasFormContent,
    walkInId,
    unit,
    visitorName,
    purpose,
    idType,
    photo,
  ]);

  function goToScanner() {
    if (navigation.canGoBack()) {
      navigation.popToTop();
    } else {
      navigation.navigate("GuardScan");
    }
  }

  // Outcomes that leave this screen. While the calling screen is on top
  // it records the outcome itself; this screen acts only when it is shown.
  const phase = state.phase;
  const isFocused = useIsFocused();
  const hasLeft = useRef(false);
  useEffect(() => {
    if (walkInId === null || hasLeft.current || !isFocused) {
      return;
    }
    if (phase === "noAnswer") {
      hasLeft.current = true;
      navigation.replace("GuardNoAnswer", { walkInId });
    } else if (phase === "declined") {
      hasLeft.current = true;
      void turnAwayWalkIn({ walkInId, reason: "RESIDENT_DECLINED" }).then(
        (summary) => {
          if (summary === null) {
            goToScanner();
          } else {
            navigation.replace("GuardWalkInDeclined", { summary });
          }
        },
      );
    } else if (phase === "cancelled" || phase === "turnedAway") {
      hasLeft.current = true;
      if (phase === "cancelled") {
        showToast(copy.walkIn.requestCancelled);
      }
      goToScanner();
    }
    // `goToScanner` and `showToast` are stable enough for a one-off exit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, walkInId, navigation, isFocused]);

  /** Saves the form under its id now; resolves the id. */
  async function saveNow(): Promise<string> {
    const draftId = walkInId ?? (await createWalkInId());
    await saveWalkInDraft({
      id: draftId,
      unit,
      visitorName,
      purpose,
      idType,
      photoMediaId: photo?.mediaId ?? null,
    });
    setWalkInId(draftId);
    return draftId;
  }

  async function handleBackPress() {
    if (phase === "waiting") {
      const shouldCancel = await askToConfirm(navigation, {
        title: copy.walkIn.cancelQuestion,
        confirmLabel: copy.walkIn.cancelConfirm,
        cancelLabel: copy.confirm.keep,
        isDestructive: true,
      });
      if (!shouldCancel || walkInId === null) {
        return;
      }
      hasLeft.current = true;
      await cancelWalkIn(walkInId);
      goToScanner();
      return;
    }
    if (phase === "form" && hasFormContent) {
      // Back keeps what was typed: "No pass" opens the same form again
      // until it is sent or cleared with "Clear form".
      await saveNow();
    }
    goToScanner();
  }

  /** "Clear form": the one way a draft is thrown away on purpose. */
  async function handleClearPress() {
    const shouldClear = await askToConfirm(navigation, {
      title: copy.walkIn.clearQuestion,
      confirmLabel: copy.walkIn.clearConfirm,
      cancelLabel: copy.confirm.keep,
      isDestructive: true,
    });
    if (!shouldClear) {
      return;
    }
    if (walkInId !== null) {
      await discardWalkIn(walkInId);
    }
    setWalkInId(null);
    setUnit(null);
    setSearchText("");
    setVisitorName("");
    setPurpose(null);
    setIdType(null);
    setPhoto(null);
    setPlate(null);
    setFieldError(null);
    setMessage(null);
    setWatchlistMatch(null);
    setHasResidentCleared(false);
  }
  useHardwareBack(() => void handleBackPress());

  async function handlePhotoPress() {
    const captured = await openCaptureSheet(navigation, "GATE_PHOTO");
    if (captured !== null) {
      setPhoto(captured);
      setFieldError(null);
    }
  }

  function openCall(target: "PRIMARY" | "ESTATE_OFFICE", id: string | null) {
    navigation.navigate("GuardCalling", {
      target,
      ...(target === "PRIMARY" && unit !== null
        ? { calleeName: unit.residentsLabel }
        : {}),
      ...(unit === null ? {} : { unitId: unit.id, unitLabel: unit.label }),
      ...(id === null ? {} : { walkInId: id }),
      ...(trimmedName === "" ? {} : { visitorName: trimmedName }),
      reasonText: copy.calling.reasonNoPass,
    });
  }

  /** Every bottom-bar action starts here: fields, then the watchlist. */
  async function handleSubmitPress() {
    if (isBusy) {
      return;
    }
    setMessage(null);
    if (formProblems.length > 0) {
      setFieldError(
        formProblems.includes("NAME_INVALID")
          ? "name"
          : formProblems.includes("PHOTO_REQUIRED")
            ? "photo"
            : formProblems.includes("ID_REQUIRED")
              ? "idType"
              : null,
      );
      return;
    }
    setFieldError(null);
    const match = hasResidentCleared
      ? watchlistMatch
      : checkWalkInWatchlist(trimmedName);
    if (match !== null && !hasResidentCleared) {
      // Shown in place of the button; nothing is sent.
      setWatchlistMatch(match);
      await saveNow();
      return;
    }

    setIsBusy(true);
    const draftId = await saveNow();
    if (mode === "call") {
      await markWalkInOffline(draftId);
      setIsBusy(false);
      openCall(canCallResident ? "PRIMARY" : "ESTATE_OFFICE", draftId);
      return;
    }
    if (hasResidentCleared) {
      // The resident already said yes about a watchlist warning: there is
      // nobody left to ask.
      await recordWalkInCallOutcome(draftId, "APPROVED", hostFirstName);
      setIsBusy(false);
      return;
    }
    const outcome = await sendWalkInRequest(draftId);
    setIsBusy(false);
    if (outcome.kind === "offline") {
      setHasNoSignal(true);
      return;
    }
    if (outcome.kind === "photoFailed") {
      // The phone has signal; only the photo did not go. The form stays so
      // the guard can try again or take the photo again.
      setMessage(copy.walkIn.photoUploadFailed);
      return;
    }
    if (outcome.kind === "refused") {
      switch (outcome.code) {
        case "WALKIN_PHOTO_REQUIRED":
          setFieldError("photo");
          break;
        case "WALKIN_ID_REQUIRED":
          setFieldError("idType");
          break;
        case "ACCESS_PAUSED":
          setFieldError("paused");
          break;
        default:
          setMessage(copy.walkIn.sendFailed);
      }
    }
    // Sent: the stored request moves the screen to the waiting state, or
    // straight to the approved one where the estate does not ask.
  }

  async function handleWatchlistTurnAway() {
    if (isBusy || watchlistMatch === null) {
      return;
    }
    setIsBusy(true);
    hasLeft.current = true;
    const summary = await turnAwayWalkIn({
      walkInId: await saveNow(),
      reason:
        watchlistMatch.entry.action === "STOP" ? "WATCHLIST_STOP" : "OTHER",
      watchlistMatch,
    });
    setIsBusy(false);
    if (summary === null) {
      hasLeft.current = false;
      setMessage(copy.walkIn.sendFailed);
    } else {
      navigation.replace("GuardWalkInDeclined", { summary });
    }
  }

  async function handleCheckInPress() {
    if (isBusy || walkInId === null) {
      return;
    }
    setIsBusy(true);
    const outcome = await admitWalkIn({
      walkInId,
      plate,
      watchlistMatch: hasResidentCleared ? watchlistMatch : null,
    });
    setIsBusy(false);
    if (outcome.status === "checkedIn") {
      hasLeft.current = true;
      dispatch({ type: "ADMITTED" });
      navigation.replace("GuardCheckedIn", { summary: outcome.summary });
    } else {
      setMessage(copy.walkIn.checkInFailed);
    }
  }

  async function handlePlatePress() {
    const saved = await openPlateSheet(navigation, plate);
    if (saved === null) {
      return;
    }
    if (saved.watchlistEntry?.action === "STOP" && walkInId !== null) {
      hasLeft.current = true;
      const summary = await turnAwayWalkIn({
        walkInId,
        reason: "WATCHLIST_STOP",
        watchlistMatch: { entry: saved.watchlistEntry, matchedOn: "PLATE" },
      });
      if (summary !== null) {
        navigation.replace("GuardWalkInDeclined", { summary });
      }
      return;
    }
    setPlate(saved.plate);
    if (saved.watchlistEntry !== null) {
      setWatchlistMatch({ entry: saved.watchlistEntry, matchedOn: "PLATE" });
      setHasResidentCleared(true);
    }
  }

  if (phase === "approved" && walkInId !== null) {
    return (
      <WalkInApproved
        approverFirstName={state.decidedByFirstName ?? hostFirstName}
        visitorName={trimmedName}
        purposeLabel={purposeLabel}
        hostName={unit?.residentsLabel ?? hostFirstName}
        unitLabel={unit?.label ?? ""}
        plate={plate}
        warningText={
          watchlistMatch === null
            ? null
            : copy.pass.watchlistWarn(watchlistMatch.entry.reason)
        }
        failureText={message}
        isSaving={isBusy}
        onClose={goToScanner}
        onPlatePress={() => void handlePlatePress()}
        onCheckInPress={() => void handleCheckInPress()}
      />
    );
  }

  if (phase === "waiting" && state.times !== null) {
    const countdown = walkInCountdown(state.times, nowMilliseconds);
    return (
      <WalkInWaiting
        unitLabel={unit?.label ?? ""}
        visitorName={trimmedName}
        visitorFirstName={visitorFirstName}
        purposeLabel={purposeLabel}
        hostFirstName={hostFirstName}
        householdFirstName={unit?.approvers[1]?.firstName ?? null}
        times={state.times}
        countdown={countdown}
        stage={
          state.serverStage !== null && state.serverStage > countdown.stage
            ? state.serverStage
            : countdown.stage
        }
        onBackPress={() => void handleBackPress()}
        onTryOtherPress={() => {
          if (walkInId !== null) {
            hasLeft.current = true;
            navigation.replace("GuardNoAnswer", { walkInId });
          }
        }}
        onCallPress={() => openCall("PRIMARY", walkInId)}
        onCancelPress={() => void handleBackPress()}
      />
    );
  }

  if (phase !== "form") {
    // An outcome is on its way to another screen.
    return <Screen>{null}</Screen>;
  }

  const isPaused = mode === "paused" || fieldError === "paused";
  const submitLabel =
    mode === "ask"
      ? copy.walkIn.askResident
      : mode === "direct"
        ? copy.walkIn.letInAndTell
        : canCallResident
          ? copy.walkIn.callResident
          : copy.walkIn.callOffice;
  const hasOpenWatchlistBlock = watchlistMatch !== null && !hasResidentCleared;

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        hasOpenWatchlistBlock ? undefined : isPaused ? (
          <Button
            label={copy.common.callEstateOffice}
            onPress={() => openCall("ESTATE_OFFICE", null)}
          />
        ) : (
          <Button
            label={submitLabel}
            isLoading={isBusy}
            disabled={
              formProblems.includes("UNIT_MISSING") ||
              formProblems.includes("PURPOSE_MISSING") ||
              trimmedName === ""
            }
            onPress={() => void handleSubmitPress()}
          />
        )
      }
    >
      <ScreenHeader
        backLabel={copy.common.back}
        onBackPress={() => void handleBackPress()}
        title={copy.walkIn.title}
        trailing={
          hasFormContent ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={copy.walkIn.clearForm}
              onPress={() => void handleClearPress()}
              hitSlop={12}
              style={styles.clearForm}
            >
              <AppText variant="bodySmall" weight="semiBold" tone="secondary">
                {copy.walkIn.clearForm}
              </AppText>
            </Pressable>
          ) : undefined
        }
      />
      <AppText tone="secondary" style={styles.subtitle}>
        {copy.walkIn.subtitle(gate?.name ?? "")}
      </AppText>

      <View style={styles.group}>
        <AppText variant="label" weight="semiBold" tone="label">
          {copy.walkIn.whichHouse}
        </AppText>
        {unit === null ? (
          <>
            <SearchField
              value={searchText}
              onChangeText={setSearchText}
              placeholder={copy.walkIn.housePlaceholder}
            />
            {matchingUnits.length > 0 ? (
              <ListCard>
                {matchingUnits.map((matchingUnit, unitPosition) => (
                  <Pressable
                    key={matchingUnit.id}
                    accessibilityRole="button"
                    accessibilityLabel={`${matchingUnit.label}. ${matchingUnit.residentsLabel}`}
                    onPress={() => {
                      setUnit(matchingUnit);
                      setSearchText("");
                      setFieldError(null);
                    }}
                    android_ripple={{ color: guardDarkColors.border.strong }}
                    style={[
                      styles.unitRow,
                      unitPosition > 0
                        ? {
                            borderTopWidth: 1,
                            borderTopColor: guardDarkColors.border.subtle,
                          }
                        : null,
                    ]}
                  >
                    <View style={styles.flexible}>
                      <AppText weight="bold">{matchingUnit.label}</AppText>
                      <AppText variant="label" weight="medium" tone="secondary">
                        {matchingUnit.residentsLabel}
                      </AppText>
                    </View>
                    {matchingUnit.isAccessPaused ? (
                      <StatusPill
                        tone="deny"
                        label={copy.walkIn.accessPaused}
                      />
                    ) : null}
                  </Pressable>
                ))}
              </ListCard>
            ) : searchText.trim() !== "" ? (
              <AppText variant="bodySmall" tone="check">
                {copy.walkIn.noMatch(searchText.trim())}
              </AppText>
            ) : null}
          </>
        ) : (
          <ListCard>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${unit.residentsLabel}. ${copy.walkIn.unitLine(unit.label, estate?.name ?? "")}`}
              accessibilityHint={copy.walkIn.changeHouse}
              onPress={() => {
                setUnit(null);
                setWatchlistMatch(null);
                setHasResidentCleared(false);
              }}
              style={styles.household}
            >
              <GuardAvatar
                initials={initialsOf(unit.residentsLabel)}
                tone={unit.isAccessPaused ? "amber" : "green"}
              />
              <View style={styles.flexible}>
                <AppText weight="bold">{unit.residentsLabel}</AppText>
                <AppText variant="label" weight="medium" tone="secondary">
                  {copy.walkIn.unitLine(unit.label, estate?.name ?? "")}
                </AppText>
              </View>
              {unit.isAccessPaused ? (
                <StatusPill tone="deny" label={copy.walkIn.accessPaused} />
              ) : (
                <Icon name="check" color={guardDarkColors.brand.green} />
              )}
            </Pressable>
          </ListCard>
        )}
        {isPaused ? (
          <Banner
            tone="deny"
            announce="alert"
            message={unit?.pauseReasonLabel ?? copy.walkIn.accessPausedBody}
          />
        ) : null}
      </View>

      <TextField
        label={copy.walkIn.visitorName}
        value={visitorName}
        onChangeText={(enteredName) => {
          setVisitorName(enteredName);
          setWatchlistMatch(null);
          setHasResidentCleared(false);
          setFieldError(null);
        }}
        autoCapitalize="words"
        autoCorrect={false}
        maxLength={60}
        error={fieldError === "name" ? copy.walkIn.nameInvalid : undefined}
      />

      <View style={styles.group}>
        <AppText variant="label" weight="semiBold" tone="label">
          {copy.walkIn.hereFor}
        </AppText>
        <RadioTileGrid
          accessibilityLabel={copy.walkIn.hereFor}
          columns={2}
          tone="white"
          options={PURPOSES.map((purposeValue) => ({
            value: purposeValue,
            label: copy.walkIn.purposes[purposeValue],
          }))}
          value={purpose}
          onChangeValue={setPurpose}
        />
      </View>

      <View style={styles.group}>
        <AppText variant="label" weight="semiBold" tone="label">
          {copy.walkIn.photo}
        </AppText>
        <ListCard style={styles.photoCard}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={
              photo === null ? copy.walkIn.takePhoto : copy.walkIn.photoSlot
            }
            onPress={() => void handlePhotoPress()}
            style={[
              styles.photoSlot,
              { backgroundColor: guardDarkColors.border.subtle },
            ]}
          >
            {photo === null ? (
              <AppText variant="meta" tone="secondary" align="center">
                {copy.walkIn.photoSlot}
              </AppText>
            ) : (
              <Image
                accessibilityIgnoresInvertColors
                source={{ uri: photo.uri }}
                style={styles.photoImage}
              />
            )}
          </Pressable>
          <View style={styles.flexible}>
            <AppText weight="bold">
              {photo === null
                ? copy.walkIn.takePhoto
                : copy.walkIn.takenAt(formatTime(photo.capturedAtMilliseconds))}
            </AppText>
            <AppText variant="label" weight="medium" tone="secondary">
              {copy.walkIn.photoHint}
            </AppText>
          </View>
          {photo === null ? null : (
            <Button
              variant="secondary"
              dimension="small"
              isBlock={false}
              label={copy.walkIn.retake}
              onPress={() => void handlePhotoPress()}
            />
          )}
        </ListCard>
        {fieldError === "photo" ? (
          <AppText variant="bodySmall" tone="deny">
            {copy.walkIn.photoRequired}
          </AppText>
        ) : null}
      </View>

      {hasIdChips ? (
        <View style={styles.group}>
          <AppText variant="label" weight="semiBold" tone="label">
            {copy.walkIn.idLabel}
          </AppText>
          <RadioTileGrid
            accessibilityLabel={copy.walkIn.idLabel}
            columns={3}
            tone="white"
            options={rules.acceptedIdTypes.map((acceptedIdType) => ({
              value: acceptedIdType,
              label: copy.walkIn.idTypes[acceptedIdType],
            }))}
            value={idType}
            onChangeValue={(chosenIdType) => {
              setIdType(chosenIdType);
              setFieldError(null);
            }}
          />
          {fieldError === "idType" ? (
            <AppText variant="bodySmall" tone="deny">
              {copy.walkIn.idRequired}
            </AppText>
          ) : null}
        </View>
      ) : null}

      {hasOpenWatchlistBlock && watchlistMatch !== null ? (
        <WatchlistBlock
          match={watchlistMatch}
          isBusy={isBusy}
          onTurnAway={() => void handleWatchlistTurnAway()}
          onReport={() =>
            navigation.navigate("GuardIncident", {
              involved: copy.incident.involvedNoPass(
                trimmedName || purposeLabel,
                unit?.label ?? "",
              ),
            })
          }
          onCallOffice={() => openCall("ESTATE_OFFICE", null)}
          onCallResident={() => openCall("PRIMARY", null)}
          onResidentSaysLetIn={() => setHasResidentCleared(true)}
        />
      ) : unit !== null && !isPaused ? (
        mode === "call" ? (
          <Banner
            tone="check"
            announce="status"
            message={copy.walkIn.offlineInfo(hostFirstName)}
          />
        ) : (
          <View style={styles.info}>
            <Icon
              name="info"
              size={18}
              color={guardDarkColors.text.secondary}
            />
            <AppText
              variant="bodySmall"
              tone="secondary"
              style={styles.flexible}
            >
              {hasResidentCleared
                ? copy.watchlist.letInRecorded
                : mode === "direct"
                  ? copy.walkIn.directInfo(hostFirstName)
                  : isQuietHours
                    ? copy.walkIn.quietHoursInfo(hostFirstName)
                    : copy.walkIn.askInfo(hostFirstName)}
            </AppText>
          </View>
        )
      ) : null}

      {message ? (
        <Banner tone="deny" announce="alert" message={message} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 24 },
  subtitle: { marginTop: -14 },
  clearForm: { minHeight: 42, justifyContent: "center" },
  group: { gap: 10 },
  flexible: { flex: 1 },
  unitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  household: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  photoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 12,
  },
  photoSlot: {
    width: PHOTO_SLOT_EDGE,
    height: PHOTO_SLOT_EDGE,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  photoImage: { width: PHOTO_SLOT_EDGE, height: PHOTO_SLOT_EDGE },
  info: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
});
