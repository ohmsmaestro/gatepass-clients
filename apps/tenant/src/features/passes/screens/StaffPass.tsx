// 24 · Recurring staff pass (StaffPass.dc.html)
import {
  formatDate,
  formatDayDateAndTime,
  formatDuration,
  formatMinutesOfDay,
  lagosDayKey,
  parseDayKey,
} from "@gatepass/core";
import { useSubmissionKey } from "@gatepass/mobile-shell";
import { OfflineWriteNotice } from "@gatepass/mobile-shell/native";
import {
  AppText,
  Banner,
  Button,
  ChipGroup,
  ConfirmSheet,
  DayToggleRow,
  ErrorState,
  Footnote,
  HeaderBar,
  Icon,
  KeyValueRows,
  ListCard,
  PickerField,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonListCard,
  StatusPill,
  TextField,
  ToggleRow,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { StaleDataBanner } from "../../../components/StaleDataBanner";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import type { PhotoSource } from "../../../lib/upload";
// The hook file, not the feature index (an import cycle through the screens).
import { useTenancy } from "../../tenancy";
import {
  StaffPhotoTile,
  staffPhotoProblemMessage,
} from "../components/StaffPhotoTile";
import { TimePickerSheet } from "../components/TimePickerSheet";
import { usePassHome } from "../hooks/usePassHome";
import {
  useCreatePass,
  useEndPass,
  usePausePass,
  useResumePass,
  useUpdatePass,
} from "../hooks/usePassMutations";
import { usePass, usePassOptions } from "../hooks/usePasses";
import { useStaffPhoto } from "../hooks/useStaffPhoto";
import { passErrorMessage } from "../model/passErrors";
import {
  type CreatePassRequest,
  NAME_MAXIMUM_LENGTH,
  NOTE_MAXIMUM_LENGTH,
  hasChanges,
} from "../model/passForm";
import {
  type PassDetail,
  type PassStatusChip,
  isPassOpen,
  passDisplayName,
  passGateCode,
  passGuestFirstName,
} from "../model/passView";
import {
  DEFAULT_STAFF_SCHEDULE,
  STAFF_ROLE_KEYS,
  type StaffRoleKey,
  type StaffScheduleValues,
  createStaffPassRequest,
  isCurrentMonth,
  scheduleChanges,
  scheduleProblem,
  scheduleValuesFromPass,
  scheduledDaysThisMonth,
  staffPassEnd,
  toggleDay,
} from "../model/staffSchedule";

const staffCopy = copy.staffAndEventPasses.staff;

/** A schedule change is sent this long after the last tap (TEN-155). */
const SAVE_DELAY_MILLISECONDS = 600;

/**
 * A staff pass. With `passId` it manages the pass: days, hours, pause and
 * arrival alerts save on their own, "End staff pass" asks first. Without
 * it (from the New pass sheet or the dashed card on Passes) it makes one.
 */
export function StaffPass() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"StaffPass">();
  const passId = route.params?.passId;
  const passQuery = usePass(passId);
  const pass = passQuery.data;
  const isGone =
    passQuery.isError && toAppError(passQuery.error).code === "NOT_FOUND";

  if (passId === undefined) {
    return (
      <CreateStaffPass
        initialName={route.params?.name ?? ""}
        initialNote={route.params?.noteForGate ?? ""}
      />
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={staffCopy.title}
        onBackPress={() => navigation.goBack()}
      />
      {pass ? (
        <ManageStaffPass
          pass={pass}
          refreshError={passQuery.error}
          dataUpdatedAt={passQuery.dataUpdatedAt}
          onRefreshPress={() => void passQuery.refetch()}
        />
      ) : isGone ? (
        <View style={styles.gone}>
          <ErrorState title={staffCopy.notFoundTitle} />
          <Button
            label={staffCopy.backToPasses}
            onPress={() => navigation.popTo("MainTabs", { screen: "Passes" })}
          />
        </View>
      ) : passQuery.isError ? (
        <LoadFailedState
          error={passQuery.error}
          onRetryPress={() => void passQuery.refetch()}
          isRetrying={passQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={staffCopy.loadingLabel}>
          <View style={styles.body}>
            <SkeletonBlock height={64} shape="card" />
            <SkeletonBlock height={168} shape="card" />
            <SkeletonListCard rowCount={2} />
            <SkeletonListCard rowCount={3} />
          </View>
        </SkeletonGroup>
      )}
    </Screen>
  );
}

/** "March 2026" for the month a pass was made in. */
function sinceMonth(createdAt: string): string {
  const createdDay = parseDayKey(lagosDayKey(createdAt));
  const monthName =
    createdDay === null ? undefined : staffCopy.monthNames[createdDay.month - 1];
  return createdDay !== null && monthName !== undefined
    ? staffCopy.monthAndYear(monthName, createdDay.year)
    : "";
}

interface ScheduleCardProps {
  values: StaffScheduleValues;
  onChangeValues: (changes: Partial<StaffScheduleValues>) => void;
  /** The problem to show under the days or the hours, if any. */
  problem: ReturnType<typeof scheduleProblem>;
  isDisabled: boolean;
}

/** The "Days" buttons and the "Arrives from" / "Leaves by" fields. */
function ScheduleCard({
  values,
  onChangeValues,
  problem,
  isDisabled,
}: ScheduleCardProps) {
  const [openTime, setOpenTime] = useState<"arrive" | "leave" | null>(null);
  return (
    <View style={styles.section}>
      <AppText variant="eyebrow" tone="secondary">
        {staffCopy.daysLabel}
      </AppText>
      <DayToggleRow
        accessibilityLabel={staffCopy.daysLabel}
        dayLetters={staffCopy.dayLetters}
        dayNames={staffCopy.dayNames}
        daysOfWeek={values.daysOfWeek}
        onToggleDay={(dayOfWeek) =>
          onChangeValues({
            daysOfWeek: toggleDay(values.daysOfWeek, dayOfWeek),
          })
        }
        isDisabled={isDisabled}
      />
      {problem?.field === "days" ? (
        <AppText variant="meta" tone="deny" accessibilityRole="alert">
          {problem.message}
        </AppText>
      ) : null}
      <View style={styles.hours}>
        <View style={styles.hour}>
          <PickerField
            label={staffCopy.arrivesFrom}
            value={formatMinutesOfDay(values.arriveFromMinutes)}
            onPress={() => setOpenTime("arrive")}
            isDisabled={isDisabled}
          />
        </View>
        <View style={styles.hour}>
          <PickerField
            label={staffCopy.leavesBy}
            value={formatMinutesOfDay(values.leaveByMinutes)}
            onPress={() => setOpenTime("leave")}
            isDisabled={isDisabled}
          />
        </View>
      </View>
      {problem?.field === "hours" ? (
        <AppText variant="meta" tone="deny" accessibilityRole="alert">
          {problem.message}
        </AppText>
      ) : null}
      <TimePickerSheet
        isOpen={openTime !== null}
        onClose={() => setOpenTime(null)}
        title={
          openTime === "leave" ? staffCopy.leavesBy : staffCopy.arrivesFrom
        }
        times={[
          openTime === "leave"
            ? {
                label: staffCopy.leavesBy,
                minutesOfDay: values.leaveByMinutes,
              }
            : {
                label: staffCopy.arrivesFrom,
                minutesOfDay: values.arriveFromMinutes,
              },
        ]}
        setLabel={staffCopy.setTime}
        onSet={([minutesOfDay]) => {
          if (minutesOfDay === undefined) {
            return;
          }
          onChangeValues(
            openTime === "leave"
              ? { leaveByMinutes: minutesOfDay }
              : { arriveFromMinutes: minutesOfDay },
          );
        }}
      />
    </View>
  );
}

interface ManageStaffPassProps {
  pass: PassDetail;
  refreshError: unknown;
  dataUpdatedAt: number;
  onRefreshPress: () => void;
}

function ManageStaffPass({
  pass,
  refreshError,
  dataUpdatedAt,
  onRefreshPress,
}: ManageStaffPassProps) {
  const navigation = useTenantNavigation();
  const theme = useTheme();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const passHome = usePassHome();
  const canManagePasses = useCan("passes.manage");
  const updatePass = useUpdatePass();
  const pausePass = usePausePass();
  const resumePass = useResumePass();
  const endPass = useEndPass();
  const { photo, choosePhoto, clearPhoto } = useStaffPhoto();
  const [isSavingPhoto, setSavingPhoto] = useState(false);

  /**
   * Edits not yet confirmed by the platform. They are drawn at once
   * (optimistic) and dropped when the save answers or fails, so the screen
   * falls back to the pass as the platform has it.
   */
  const [pendingValues, setPendingValues] =
    useState<StaffScheduleValues | null>(null);
  const [pendingPaused, setPendingPaused] = useState<boolean | null>(null);
  const [isEndSheetOpen, setEndSheetOpen] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);

  const savedValues = scheduleValuesFromPass(pass);
  const values = pendingValues ?? savedValues;
  const problem = scheduleProblem(values);
  const isOpen = isPassOpen(pass);
  const isPaused = pendingPaused ?? pass.status === "PAUSED";
  const canEdit = isOpen && canManagePasses && isOnline;
  const estateName = pass.estateName || passHome.estateName;
  const displayName = passDisplayName(pass);

  /**
   * Sends the edits waiting to be saved: `PATCH /tenant/passes/{id}` with
   * `If-Match`. Kept in a ref so the timer and the unmount both send the
   * newest edits against the newest pass.
   */
  const sendPendingValues = useRef<() => void>(() => undefined);
  useEffect(() => {
    sendPendingValues.current = () => {
      const sentValues = pendingValues;
      if (sentValues === null || scheduleProblem(sentValues)) {
        // Nothing to send, or not sendable yet ("Pick at least one day").
        return;
      }
      const changes = scheduleChanges(sentValues, pass);
      if (!hasChanges(changes)) {
        setPendingValues(null);
        return;
      }
      updatePass.mutate(
        { passId: pass.id, version: pass.version, changes },
        {
          onSuccess() {
            setPendingValues((currentValues) =>
              // A newer edit made while this one was saving stays, and is sent next.
              currentValues === sentValues ? null : currentValues,
            );
          },
          onError(thrownValue) {
            // Back to what the platform has.
            setPendingValues(null);
            const appError = toAppError(thrownValue);
            showToast(
              appError.code === "PASS_NOT_EDITABLE" ||
                appError.code === "ACCESS_PAUSED"
                ? passErrorMessage(appError, passHome)
                : staffCopy.saveFailed,
            );
          },
        },
      );
    };
  });

  /** True from an edit until its save is sent, so leaving the screen sends it. */
  const hasUnsentValues = useRef(false);
  useEffect(() => {
    if (pendingValues === null) {
      return undefined;
    }
    hasUnsentValues.current = true;
    const timer = setTimeout(() => {
      hasUnsentValues.current = false;
      sendPendingValues.current();
    }, SAVE_DELAY_MILLISECONDS);
    return () => clearTimeout(timer);
  }, [pendingValues]);
  useEffect(
    () => () => {
      if (hasUnsentValues.current) {
        sendPendingValues.current();
      }
    },
    [],
  );

  function changeValues(changes: Partial<StaffScheduleValues>) {
    setPendingValues({ ...values, ...changes });
  }

  /**
   * Puts a photo on the pass, or takes it off (`null`):
   * `PATCH /tenant/passes/{id}` with `schedule.photoFileId`. The picked
   * photo stays as the preview until the platform has answered.
   */
  function savePhoto(photoFileId: string | null) {
    setSavingPhoto(true);
    updatePass.mutate(
      {
        passId: pass.id,
        version: pass.version,
        changes: { schedule: { photoFileId } },
      },
      {
        onSuccess: () => clearPhoto(),
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          if (appError.fieldIssue("schedule.photoFileId") !== undefined) {
            clearPhoto("uploadFailed");
            return;
          }
          clearPhoto();
          showToast(
            appError.code === "PASS_NOT_EDITABLE" ||
              appError.code === "ACCESS_PAUSED"
              ? passErrorMessage(appError, passHome)
              : staffCopy.saveFailed,
          );
        },
        onSettled: () => setSavingPhoto(false),
      },
    );
  }

  async function changePhoto(source: PhotoSource) {
    const photoFileId = await choosePhoto(source);
    if (photoFileId !== null) {
      savePhoto(photoFileId);
    }
  }

  function changePaused(shouldPause: boolean) {
    setPendingPaused(shouldPause);
    (shouldPause ? pausePass : resumePass).mutate(pass.id, {
      onSettled: () => setPendingPaused(null),
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        showToast(
          appError.code === "PASS_NOT_EDITABLE" ||
            appError.code === "ACCESS_PAUSED"
            ? passErrorMessage(appError, passHome)
            : staffCopy.saveFailed,
        );
      },
    });
  }

  function end() {
    setEndError(null);
    endPass.mutate(pass.id, {
      onSuccess() {
        setEndSheetOpen(false);
        showToast(staffCopy.ended);
        navigation.popTo("MainTabs", { screen: "Passes" });
      },
      onError(thrownValue) {
        setEndSheetOpen(false);
        setEndError(passErrorMessage(toAppError(thrownValue), passHome));
      },
    });
  }

  const statusChip: PassStatusChip = !isOpen
    ? { label: copy.passes.status.ended, tone: "neutral" }
    : isPaused
      ? { label: copy.passes.status.paused, tone: "check" }
      : { label: copy.passes.status.active, tone: "allow" };

  const now = new Date();
  const stats =
    pass.stats && isCurrentMonth(pass.stats.month, now) ? pass.stats : undefined;
  const hasVisits =
    stats !== undefined && (stats.daysCame > 0 || stats.visits > 0);

  return (
    <View style={styles.body}>
      <StaleDataBanner
        error={refreshError}
        dataUpdatedAt={dataUpdatedAt}
        onRetryPress={onRefreshPress}
      />
      <View style={styles.identity}>
        <StaffPhotoTile
          displayName={displayName}
          photoUri={photo.localUri ?? pass.schedule?.photoUrl}
          isUploading={photo.isUploading || isSavingPhoto}
          isDisabled={!canEdit}
          onChoosePhoto={(source) => void changePhoto(source)}
          onRemovePhoto={
            pass.schedule?.photoUrl ? () => savePhoto(null) : undefined
          }
        />
        <View style={styles.identityWords}>
          <AppText variant="section">{displayName}</AppText>
          <AppText variant="bodySmall" tone="secondary">
            {staffCopy.identity(
              pass.schedule?.roleLabel || copy.passes.type.STAFF,
              sinceMonth(pass.createdAt),
            )}
          </AppText>
        </View>
        <StatusPill tone={statusChip.tone} label={statusChip.label} />
      </View>
      {photo.problem !== null ? (
        <Banner
          tone="deny"
          variant="row"
          announce="alert"
          message={staffPhotoProblemMessage(photo.problem)}
        />
      ) : null}
      {pass.suspended && isOpen ? (
        <Banner
          tone="check"
          icon="warning"
          message={copy.passes.detail.accessPaused(estateName)}
        />
      ) : null}
      <ScheduleCard
        values={values}
        onChangeValues={changeValues}
        problem={problem}
        isDisabled={!canEdit}
      />
      {isOpen ? (
        <ListCard>
          <View style={{ paddingHorizontal: theme.spacing.large }}>
            <ToggleRow
              title={staffCopy.pauseTitle}
              detail={staffCopy.pauseDetail}
              isOn={isPaused}
              onChangeOn={changePaused}
              isDisabled={
                !canEdit || pausePass.isPending || resumePass.isPending
              }
            />
            <ToggleRow
              title={staffCopy.alertsTitle}
              detail={staffCopy.alertsDetail}
              isOn={values.arrivalAlerts}
              onChangeOn={(arrivalAlerts) => changeValues({ arrivalAlerts })}
              isDisabled={!canEdit}
            />
          </View>
        </ListCard>
      ) : null}
      {isOpen && canManagePasses && !isOnline ? (
        <AppText variant="meta" tone="secondary">
          {copy.common.needsInternet}
        </AppText>
      ) : null}
      <View style={styles.section}>
        <AppText variant="eyebrow" tone="secondary">
          {staffCopy.thisMonth}
        </AppText>
        <ListCard accessibilityLabel={staffCopy.statsLabel}>
          <View style={{ paddingHorizontal: theme.spacing.large }}>
            {stats !== undefined && hasVisits ? (
              <KeyValueRows
                rows={[
                  {
                    label: staffCopy.visitsLabel,
                    value: staffCopy.visitsValue(
                      stats.daysCame,
                      // The platform counts the days the schedule expected
                      // (`expectedDays`); an answer without it is counted
                      // from the schedule on the phone.
                      Math.max(
                        stats.daysCame,
                        stats.expectedDays ??
                          scheduledDaysThisMonth(
                            savedValues.daysOfWeek,
                            now,
                            pass.createdAt,
                          ),
                      ),
                    ),
                  },
                  ...(typeof stats.averageMinutesOnSite === "number"
                    ? [
                        {
                          label: staffCopy.averageLabel,
                          value: formatDuration(stats.averageMinutesOnSite),
                        },
                      ]
                    : []),
                  ...(stats.lastSeenAt
                    ? [
                        {
                          label: staffCopy.lastVisitLabel,
                          value: formatDayDateAndTime(stats.lastSeenAt),
                        },
                      ]
                    : []),
                ]}
              />
            ) : (
              <AppText tone="secondary" style={styles.noVisits}>
                {staffCopy.noVisits}
              </AppText>
            )}
          </View>
        </ListCard>
      </View>
      {isOpen ? (
        <Footnote icon="clock">
          {staffCopy.endsWithTenancy(formatDate(pass.validUntil))}
        </Footnote>
      ) : null}
      {endError ? (
        <Banner tone="deny" announce="alert" message={endError} />
      ) : null}
      {isOpen && canManagePasses ? (
        <Button
          label={staffCopy.endPass}
          variant="destructiveOutline"
          leadingIcon={
            <Icon
              name="trash"
              size={18}
              color={theme.colors.status.deny.solid}
            />
          }
          disabled={!isOnline}
          onPress={() => setEndSheetOpen(true)}
        />
      ) : null}
      <ConfirmSheet
        isOpen={isEndSheetOpen}
        onClose={() => setEndSheetOpen(false)}
        title={staffCopy.endTitle(passGuestFirstName(pass))}
        body={staffCopy.endBody(passGateCode(pass))}
        confirmLabel={staffCopy.endConfirm}
        cancelLabel={staffCopy.endCancel}
        onConfirm={end}
        isDestructive
        isConfirming={endPass.isPending}
      />
    </View>
  );
}

interface CreateStaffPassProps {
  initialName: string;
  initialNote: string;
}

/** Not designed (G-05): the same screen with a name and a role, and "Create staff pass". */
function CreateStaffPass({ initialName, initialNote }: CreateStaffPassProps) {
  const navigation = useTenantNavigation();
  const theme = useTheme();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const passHome = usePassHome();
  const tenantContext = useTenantContext();
  const canManagePasses = useCan("passes.manage");
  const passOptionsQuery = usePassOptions();
  // A household member cannot read the tenancy; the pass then runs a year.
  const tenancyQuery = useTenancy({
    isEnabled: tenantContext?.role === "OWNER",
  });
  const createPass = useCreatePass();
  const { keyFor, renewKey } = useSubmissionKey();
  const { photo, choosePhoto, clearPhoto } = useStaffPhoto();

  const [openedAt] = useState(() => Date.now());
  const [name, setName] = useState(initialName.slice(0, NAME_MAXIMUM_LENGTH));
  const [roleKey, setRoleKey] = useState<StaffRoleKey>("CLEANER");
  const [noteForGate, setNoteForGate] = useState(initialNote);
  const [values, setValues] = useState(DEFAULT_STAFF_SCHEDULE);
  const [hasTriedToSubmit, setTriedToSubmit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  /**
   * The request of this submission. The pass starts "now", so the body is
   * built once per set of answers and reused for retries: the same body
   * keeps the same idempotency key.
   */
  const submission = useRef<{
    fingerprint: string;
    request: CreatePassRequest;
  } | null>(null);

  const staffNotAllowed =
    passOptionsQuery.data?.limits.residentsCanAddStaff === false;
  const trimmedName = name.trim();
  const nameError = !hasTriedToSubmit
    ? undefined
    : trimmedName.length === 0
      ? staffCopy.nameMissing
      : trimmedName.length > NAME_MAXIMUM_LENGTH
        ? staffCopy.nameTooLong
        : undefined;
  const noteError =
    noteForGate.trim().length > NOTE_MAXIMUM_LENGTH
      ? staffCopy.noteTooLong
      : undefined;
  const problem = scheduleProblem(values);
  const tenancyEndsOn = tenancyQuery.data?.period.endsOn;
  const staffNotAllowedMessage = passHome.estateName
    ? copy.passes.newPass.staffNotAllowed(passHome.estateName)
    : copy.passes.newPass.notEditableFallback;

  function submit() {
    setTriedToSubmit(true);
    setFormError(null);
    if (
      trimmedName.length === 0 ||
      trimmedName.length > NAME_MAXIMUM_LENGTH ||
      noteError !== undefined ||
      problem !== undefined
    ) {
      return;
    }
    const roleLabel =
      roleKey === "OTHER" ? staffCopy.otherRoleLabel : staffCopy.roles[roleKey];
    const fingerprint = JSON.stringify({
      trimmedName,
      roleLabel,
      noteForGate,
      values,
      tenancyEndsOn,
      photoFileId: photo.fileId,
    });
    if (submission.current?.fingerprint !== fingerprint) {
      const now = new Date();
      submission.current = {
        fingerprint,
        request: createStaffPassRequest({
          name: trimmedName,
          roleLabel,
          noteForGate,
          values,
          now,
          validUntil: staffPassEnd(now, tenancyEndsOn),
          photoFileId: photo.fileId,
        }),
      };
    }
    const { request } = submission.current;
    createPass.mutate(
      { request, idempotencyKey: keyFor(request) },
      {
        onSuccess(createdPass) {
          renewKey();
          submission.current = null;
          navigation.replace("PassShare", {
            passId: createdPass.id,
            createdInSeconds: Math.max(
              1,
              Math.round((Date.now() - openedAt) / 1000),
            ),
          });
        },
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          if (appError.code === "IDEMPOTENCY_KEY_REUSED") {
            renewKey();
          }
          if (appError.fieldIssue("schedule.photoFileId") !== undefined) {
            // The stored photo cannot be used: it comes off, the rest stays.
            clearPhoto("uploadFailed");
            return;
          }
          if (appError.code === "PASS_STAFF_NOT_ALLOWED") {
            // The estate turned staff passes off: say so and leave.
            showToast(passErrorMessage(appError, passHome));
            navigation.goBack();
            return;
          }
          setFormError(passErrorMessage(appError, passHome));
        },
      },
    );
  }

  const isBlocked = staffNotAllowed || !canManagePasses;

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice message={copy.common.needsInternet} />
          <Button
            label={staffCopy.create}
            isLoading={createPass.isPending}
            disabled={!isOnline || isBlocked || photo.isUploading}
            onPress={submit}
          />
        </View>
      }
    >
      <HeaderBar
        title={staffCopy.title}
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.body}>
        {staffNotAllowed ? (
          <Banner tone="check" icon="warning" message={staffNotAllowedMessage} />
        ) : null}
        <View style={styles.identity}>
          <StaffPhotoTile
            displayName={trimmedName}
            photoUri={photo.localUri}
            isUploading={photo.isUploading}
            isDisabled={!isOnline || isBlocked || createPass.isPending}
            onChoosePhoto={(source) => void choosePhoto(source)}
            onRemovePhoto={() => clearPhoto()}
          />
          <AppText
            variant="bodySmall"
            tone="secondary"
            style={styles.identityWords}
          >
            {photo.fileId !== null ? staffCopy.photoAdded : staffCopy.photoHint}
          </AppText>
        </View>
        {photo.problem !== null ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={staffPhotoProblemMessage(photo.problem)}
          />
        ) : null}
        <TextField
          label={staffCopy.nameLabel}
          placeholder={staffCopy.namePlaceholder}
          value={name}
          onChangeText={setName}
          error={nameError}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={NAME_MAXIMUM_LENGTH}
          editable={!createPass.isPending && !isBlocked}
        />
        <View style={styles.section}>
          <AppText variant="label" tone="label">
            {staffCopy.roleLabel}
          </AppText>
          <ChipGroup
            accessibilityLabel={staffCopy.roleLabel}
            options={STAFF_ROLE_KEYS.map((staffRoleKey) => ({
              value: staffRoleKey,
              label: staffCopy.roles[staffRoleKey],
            }))}
            value={roleKey}
            onChangeValue={setRoleKey}
            isDisabled={createPass.isPending || isBlocked}
          />
        </View>
        <ScheduleCard
          values={values}
          onChangeValues={(changes) =>
            setValues((currentValues) => ({ ...currentValues, ...changes }))
          }
          problem={hasTriedToSubmit ? problem : undefined}
          isDisabled={createPass.isPending || isBlocked}
        />
        <ListCard>
          <View style={{ paddingHorizontal: theme.spacing.large }}>
            <ToggleRow
              title={staffCopy.alertsTitle}
              detail={staffCopy.alertsDetail}
              isOn={values.arrivalAlerts}
              onChangeOn={(arrivalAlerts) =>
                setValues((currentValues) => ({
                  ...currentValues,
                  arrivalAlerts,
                }))
              }
              isDisabled={createPass.isPending || isBlocked}
            />
          </View>
        </ListCard>
        <TextField
          label={staffCopy.noteLabel}
          value={noteForGate}
          onChangeText={setNoteForGate}
          error={noteError}
          editable={!createPass.isPending && !isBlocked}
        />
        {tenancyEndsOn ? (
          <Footnote icon="clock">
            {staffCopy.endsWithTenancy(
              formatDate(staffPassEnd(new Date(), tenancyEndsOn)),
            )}
          </Footnote>
        ) : null}
        {formError ? (
          <Banner tone="deny" announce="alert" message={formError} />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 16 },
  gone: { flex: 1, justifyContent: "center", gap: 16 },
  identity: { flexDirection: "row", alignItems: "center", gap: 12 },
  identityWords: { flex: 1, gap: 2 },
  section: { gap: 10 },
  hours: { flexDirection: "row", gap: 12 },
  hour: { flex: 1 },
  noVisits: { paddingVertical: 16 },
  footer: { gap: 8 },
});
