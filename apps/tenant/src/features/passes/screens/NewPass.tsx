// 19 · New pass (NewPass.dc.html)
import { useSubmissionKey } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  BottomSheetPanel,
  Button,
  Card,
  Footnote,
  Icon,
  IconButton,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  Stepper,
  TextField,
  TextLink,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import { analytics } from "../../../lib/analytics";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import { RecentGuestChips } from "../components/RecentGuestChips";
import { useOwnerFirstName } from "../hooks/usePassHome";
import { useCreatePass, useUpdatePass } from "../hooks/usePassMutations";
import { usePass, usePassOptions } from "../hooks/usePasses";
import { pickContactName } from "../../../lib/contactPicker";
import { passErrorMessage } from "../model/passErrors";
import {
  type CreatePassRequest,
  NAME_MAXIMUM_LENGTH,
  NOTE_MAXIMUM_LENGTH,
  type PassFormValues,
  createPassRequest,
  hasChanges,
  initialPassFormValues,
  nameProblem,
  noteProblem,
  passFormValuesFromPass,
  updatePassRequest,
} from "../model/passForm";
import {
  MAXIMUM_PARTY_SIZE,
  MINIMUM_PARTY_SIZE,
  deliveryWindowChoices,
  windowProblem,
  windowSummary,
} from "../model/passWindow";
import { type Pass, type PassType, entriesLabel } from "../model/passView";
import {
  OfflinePassRefused,
  createOfflinePass,
} from "../offline/offlinePassCreation";
import { useWhenDraftStore } from "../state/whenDraft";

const PASS_TYPES: readonly PassType[] = ["GUEST", "DELIVERY", "STAFF", "EVENT"];
const MAXIMUM_RECENT_CHIPS = 8;
const MILLISECONDS_PER_SECOND = 1000;

/**
 * Bottom sheet that makes a guest or delivery pass and hands staff and
 * event passes to their own screens. With `passId` it edits the time and
 * the note of an existing pass ("Edit pass"). Without internet a guest or
 * delivery pass is signed on the phone and queued (see
 * `offline/offlinePassCreation`); editing, staff and event passes wait
 * for a connection.
 */
export function NewPass() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"NewPass">();
  const passId = route.params?.passId;
  const canManagePasses = useCan("passes.manage");
  const tenantContext = useTenantContext();
  const passQuery = usePass(passId);
  const ownerFirstName = useOwnerFirstName();
  const close = () => navigation.goBack();
  const isEditing = passId !== undefined;
  useEffect(() => {
    if (!isEditing) {
      // The route does not say which button opened the sheet.
      analytics.track("pass_sheet_opened", { source: "unknown" });
    }
  }, [isEditing]);

  if (!canManagePasses) {
    return (
      <SheetFrame title={copy.passes.newPass.title} onClose={close}>
        <Banner
          tone="neutral"
          message={[
            copy.passes.list.noPermissionTitle(tenantContext?.unitLabel ?? ""),
            copy.passes.list.noPermissionBody(ownerFirstName),
          ].join(". ")}
        />
      </SheetFrame>
    );
  }

  if (passId !== undefined) {
    if (passQuery.data) {
      return (
        <PassForm
          // A changed version is a pass edited elsewhere: refill the sheet.
          key={passQuery.data.version}
          pass={passQuery.data}
          initialValues={passFormValuesFromPass(passQuery.data)}
        />
      );
    }
    return (
      <SheetFrame title={copy.passes.newPass.editTitle} onClose={close}>
        {passQuery.isError ? (
          <LoadFailedState
            error={passQuery.error}
            onRetryPress={() => void passQuery.refetch()}
            isRetrying={passQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.passes.newPass.loadingLabel}>
            <View style={styles.skeleton}>
              <SkeletonBlock height={54} shape="card" />
              <SkeletonBlock height={120} shape="card" />
              <SkeletonBlock height={54} shape="card" />
            </View>
          </SkeletonGroup>
        )}
      </SheetFrame>
    );
  }

  return (
    <PassForm
      initialValues={initialPassFormValues(new Date(), {
        type: route.params?.type,
        name: route.params?.name,
      })}
    />
  );
}

interface SheetFrameProps {
  title: string;
  onClose: () => void;
  isDismissible?: boolean;
  children: ReactNode;
}

/** The sheet with its title and round close button. */
function SheetFrame({
  title,
  onClose,
  isDismissible = true,
  children,
}: SheetFrameProps) {
  return (
    <BottomSheetPanel onClose={onClose} isDismissible={isDismissible}>
      <View style={styles.titleRow}>
        <AppText variant="heading" accessibilityRole="header">
          {title}
        </AppText>
        <IconButton
          icon="close"
          accessibilityLabel={copy.common.close}
          disabled={!isDismissible}
          onPress={onClose}
        />
      </View>
      {children}
    </BottomSheetPanel>
  );
}

interface PassFormProps {
  initialValues: PassFormValues;
  /** Edit mode: the pass being changed. */
  pass?: Pass;
}

function PassForm({ initialValues, pass }: PassFormProps) {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const tenantContext = useTenantContext();
  const passOptionsQuery = usePassOptions();
  const createPass = useCreatePass();
  const updatePass = useUpdatePass();
  const { keyFor, renewKey } = useSubmissionKey();
  const whenResult = useWhenDraftStore((whenDraft) => whenDraft.result);

  const [openedAt] = useState(() => Date.now());
  const [values, setValues] = useState(initialValues);
  const [hasTriedToSubmit, setTriedToSubmit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [contactsNotice, setContactsNotice] = useState<string | null>(null);
  /**
   * The request of this submission. A delivery pass starts "now", so the
   * body is built once and reused for retries: the same body keeps the
   * same `Idempotency-Key`.
   */
  const submission = useRef<{
    valuesFingerprint: string;
    request: CreatePassRequest;
  } | null>(null);

  const isEditing = pass !== undefined;
  const [isSigningOffline, setSigningOffline] = useState(false);
  const isBusy =
    createPass.isPending || updatePass.isPending || isSigningOffline;
  const limits = passOptionsQuery.data?.limits;
  const unitLabel = tenantContext?.unitLabel ?? "";
  const estateName = tenantContext?.estateName ?? "";
  const continuesElsewhere = values.type === "STAFF" || values.type === "EVENT";

  // "Set time" on the "When" sheet hands its choice back here.
  useEffect(() => {
    if (whenResult === null) {
      return;
    }
    setValues((currentValues) => ({
      ...currentValues,
      window: whenResult.window,
      deliveryWindowMinutes: whenResult.deliveryWindowMinutes,
    }));
    setFormError(null);
    useWhenDraftStore.getState().clear();
  }, [whenResult]);
  useEffect(() => () => useWhenDraftStore.getState().clear(), []);

  // The estate's delivery limit may be shorter than the default window.
  const deliveryChoices = deliveryWindowChoices(limits?.deliveryWindowMinutes);
  const deliveryMinutes = deliveryChoices.includes(values.deliveryWindowMinutes)
    ? values.deliveryWindowMinutes
    : (deliveryChoices[0] ?? values.deliveryWindowMinutes);

  function change(changes: Partial<PassFormValues>) {
    setFormError(null);
    setValues((currentValues) => ({ ...currentValues, ...changes }));
  }

  function close() {
    navigation.goBack();
  }

  function whenText(): string {
    if (isEditing) {
      return windowSummary(values.window, new Date());
    }
    if (values.type === "DELIVERY") {
      return copy.passes.newPass.when.nextMinutes(deliveryMinutes);
    }
    if (values.type === "STAFF") {
      return copy.passes.newPass.when.staffNextStep;
    }
    if (values.type === "EVENT") {
      return copy.passes.newPass.when.eventNextStep;
    }
    return windowSummary(values.window, new Date());
  }

  function openWhenSheet() {
    if (!isEditing && values.type !== "GUEST" && values.type !== "DELIVERY") {
      return;
    }
    useWhenDraftStore.getState().openWith({
      // An existing pass keeps its own start: its window is edited as is.
      type: !isEditing && values.type === "DELIVERY" ? "DELIVERY" : "GUEST",
      window: values.window,
      deliveryWindowMinutes: deliveryMinutes,
    });
    navigation.navigate("WhenSheet");
  }

  function pickFromContacts() {
    setContactsNotice(null);
    void pickContactName().then((pickedContact) => {
      if (pickedContact.outcome === "picked") {
        change({ name: pickedContact.name.slice(0, NAME_MAXIMUM_LENGTH) });
      } else if (pickedContact.outcome === "denied") {
        setContactsNotice(copy.passes.newPass.contactsDenied);
      }
    });
  }

  function showError(thrownValue: unknown) {
    const appError = toAppError(thrownValue);
    if (appError.code === "IDEMPOTENCY_KEY_REUSED") {
      renewKey();
    }
    setFormError(passErrorMessage(appError, { unitLabel, estateName }));
  }

  function submit() {
    setTriedToSubmit(true);
    setFormError(null);
    const submittedValues = {
      ...values,
      deliveryWindowMinutes: deliveryMinutes,
    };
    if (
      nameProblem(submittedValues) !== undefined ||
      noteProblem(submittedValues) !== undefined
    ) {
      return;
    }
    if (pass !== undefined) {
      saveChanges(pass, submittedValues);
      return;
    }
    if (submittedValues.type === "STAFF" || submittedValues.type === "EVENT") {
      if (
        submittedValues.type === "STAFF" &&
        limits?.residentsCanAddStaff === false
      ) {
        setFormError(
          estateName
            ? copy.passes.newPass.staffNotAllowed(estateName)
            : copy.passes.newPass.notEditableFallback,
        );
        return;
      }
      // Days, hours and guest limits are chosen on the type's own screen.
      navigation.replace(
        submittedValues.type === "STAFF" ? "StaffPass" : "EventPass",
        {
          name: submittedValues.name.trim(),
          noteForGate: submittedValues.noteForGate.trim(),
        },
      );
      return;
    }
    if (submittedValues.type === "GUEST") {
      const foundProblem = windowProblem(
        submittedValues.window,
        new Date(),
        limits?.longestGuestPassHours,
        estateName,
      );
      if (foundProblem !== null) {
        setFormError(foundProblem);
        return;
      }
    }
    if (!isOnline) {
      signOffline(submittedValues);
      return;
    }
    const valuesFingerprint = JSON.stringify(submittedValues);
    if (submission.current?.valuesFingerprint !== valuesFingerprint) {
      submission.current = {
        valuesFingerprint,
        request: createPassRequest(submittedValues, new Date()),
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
              Math.round((Date.now() - openedAt) / MILLISECONDS_PER_SECOND),
            ),
          });
        },
        onError: showError,
      },
    );
  }

  /**
   * No internet: the pass is signed on the phone with a reserved gate code
   * and waits in the queue; 20 opens on it at once with the QR and the code.
   */
  function signOffline(submittedValues: PassFormValues) {
    if (tenantContext === null) {
      setFormError(copy.passes.offline.connectOnce);
      return;
    }
    setSigningOffline(true);
    void createOfflinePass(submittedValues, {
      tenancyId: tenantContext.tenancyId,
      estateName,
    })
      .then((queuedPass) => {
        navigation.replace("PassShare", {
          passId: queuedPass.clientRef,
          createdInSeconds: Math.max(
            1,
            Math.round((Date.now() - openedAt) / MILLISECONDS_PER_SECOND),
          ),
        });
      })
      .catch((thrownValue: unknown) => {
        setFormError(
          thrownValue instanceof OfflinePassRefused
            ? thrownValue.message
            : copy.passes.offline.couldNotSign,
        );
      })
      .finally(() => setSigningOffline(false));
  }

  function saveChanges(existingPass: Pass, submittedValues: PassFormValues) {
    const foundProblem = windowProblem(
      submittedValues.window,
      new Date(),
      existingPass.type === "GUEST" ? limits?.longestGuestPassHours : undefined,
      estateName,
    );
    if (foundProblem !== null) {
      setFormError(foundProblem);
      return;
    }
    const changes = updatePassRequest(submittedValues, existingPass);
    if (!hasChanges(changes)) {
      close();
      return;
    }
    updatePass.mutate(
      { passId: existingPass.id, version: existingPass.version, changes },
      {
        onSuccess() {
          showToast(copy.passes.newPass.passUpdated);
          close();
        },
        onError(thrownValue) {
          if (toAppError(thrownValue).code === "CONFLICT_STALE_VERSION") {
            // The fresh pass refills the sheet (keyed by version).
            showToast(copy.passes.newPass.changedElsewhere);
            return;
          }
          showError(thrownValue);
        },
      },
    );
  }

  const nameError = hasTriedToSubmit ? nameProblem(values) : undefined;
  const noteError = hasTriedToSubmit ? noteProblem(values) : undefined;
  const recentNames = [
    ...new Set(
      (passOptionsQuery.data?.recents ?? [])
        .map((recent) => recent.guestName.trim())
        .filter(Boolean),
    ),
  ].slice(0, MAXIMUM_RECENT_CHIPS);
  const canChangeWhen =
    isEditing || values.type === "GUEST" || values.type === "DELIVERY";
  // A guest or delivery pass can be signed on the phone; the rest waits.
  const needsInternet = !isOnline && (isEditing || continuesElsewhere);

  return (
    <SheetFrame
      title={
        isEditing ? copy.passes.newPass.editTitle : copy.passes.newPass.title
      }
      onClose={close}
      isDismissible={!isBusy}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.form}
      >
        <SegmentedControl
          accessibilityLabel={copy.passes.newPass.typeLabel}
          options={PASS_TYPES.map((passType) => ({
            value: passType,
            label: copy.passes.type[passType],
          }))}
          value={values.type}
          onChangeValue={(passType) => change({ type: passType })}
          // The type of an existing pass cannot change.
          isDisabled={isEditing || isBusy}
        />
        <TextField
          label={copy.passes.newPass.nameLabel[values.type]}
          value={values.name}
          onChangeText={(name) => change({ name })}
          error={nameError}
          autoCapitalize="words"
          autoCorrect={false}
          maxLength={NAME_MAXIMUM_LENGTH}
          returnKeyType="done"
          // The platform keeps the name of an existing pass.
          editable={!isEditing && !isBusy}
          helperText={contactsNotice ?? undefined}
          trailingSlot={
            // An event is named, not picked: no contact and no recent guest.
            isEditing || values.type === "EVENT" ? undefined : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={copy.passes.newPass.pickFromContacts}
                hitSlop={12}
                disabled={isBusy}
                onPress={pickFromContacts}
              >
                <Icon
                  name="people"
                  size={22}
                  color={theme.colors.textSecondary}
                />
              </Pressable>
            )
          }
        />
        {!isEditing && values.type !== "EVENT" && recentNames.length > 0 ? (
          <RecentGuestChips
            names={recentNames}
            selectedName={values.name}
            onNamePress={(name) => change({ name })}
            isDisabled={isBusy}
          />
        ) : null}
        <Card isPadded={false}>
          <View
            style={[
              styles.whenRow,
              { borderBottomColor: theme.colors.hairline },
            ]}
          >
            <View style={styles.whenWords}>
              <AppText variant="meta" tone="secondary">
                {copy.passes.newPass.whenLabel}
              </AppText>
              <AppText variant="body" weight="bold">
                {whenText()}
              </AppText>
            </View>
            {canChangeWhen ? (
              <TextLink
                label={copy.passes.newPass.change}
                variant="bodySmall"
                disabled={isBusy}
                onPress={openWhenSheet}
              />
            ) : null}
          </View>
          <View style={styles.splitRow}>
            <View style={styles.entries}>
              <AppText variant="meta" tone="secondary">
                {copy.passes.newPass.entriesLabel}
              </AppText>
              <AppText variant="body" weight="bold">
                {entriesLabel(values.type, pass?.entryRule ?? "SINGLE")}
              </AppText>
            </View>
            {continuesElsewhere ? null : (
              <View
                style={[
                  styles.people,
                  { borderLeftColor: theme.colors.hairline },
                ]}
              >
                <Stepper
                  label={copy.passes.newPass.peopleLabel}
                  detail={copy.passes.people(values.partySize)}
                  value={values.partySize}
                  onChangeValue={(partySize) => change({ partySize })}
                  minimum={MINIMUM_PARTY_SIZE}
                  maximum={MAXIMUM_PARTY_SIZE}
                  decreaseAccessibilityLabel={copy.passes.newPass.fewerPeople}
                  increaseAccessibilityLabel={copy.passes.newPass.morePeople}
                  // The platform keeps the party size of an existing pass.
                  isDisabled={isEditing || isBusy}
                />
              </View>
            )}
          </View>
        </Card>
        <TextField
          label={copy.passes.newPass.noteLabel}
          value={values.noteForGate}
          onChangeText={(noteForGate) => change({ noteForGate })}
          placeholder={copy.passes.newPass.notePlaceholder[values.type]}
          error={noteError}
          maxLength={NOTE_MAXIMUM_LENGTH}
          editable={!isBusy}
        />
        <Footnote icon="shieldCheck">
          {unitLabel
            ? copy.passes.newPass.assurance(unitLabel)
            : copy.passes.newPass.assuranceNoUnit}
        </Footnote>
        {!isEditing && values.type !== "EVENT" ? (
          <TextLink
            label={copy.passes.newPass.eventLink}
            variant="bodySmall"
            align="center"
            disabled={isBusy}
            onPress={() =>
              navigation.replace("EventPass", {
                name: "",
                noteForGate: values.noteForGate.trim(),
              })
            }
          />
        ) : null}
        {formError ? (
          <Banner tone="deny" announce="alert" message={formError} />
        ) : null}
        {needsInternet ? (
          <Banner
            tone="check"
            icon="warning"
            message={
              isEditing
                ? copy.common.needsInternet
                : copy.passes.newPass.offlineNotice
            }
          />
        ) : null}
        <Button
          label={
            isEditing
              ? copy.passes.newPass.saveChanges
              : continuesElsewhere
                ? copy.passes.newPass.continueToNextStep
                : copy.passes.newPass.sharePass
          }
          leadingIcon={
            // Staff and event passes are finished on their own screen.
            isEditing || continuesElsewhere ? undefined : (
              <Icon name="share" size={18} color={theme.colors.actionText} />
            )
          }
          isLoading={isBusy}
          disabled={needsInternet}
          onPress={submit}
        />
      </ScrollView>
    </SheetFrame>
  );
}

const styles = StyleSheet.create({
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  skeleton: { gap: 14, paddingBottom: 16 },
  form: { gap: 14, paddingBottom: 8 },
  whenRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  whenWords: { flex: 1, gap: 2 },
  splitRow: { flexDirection: "row", alignItems: "stretch" },
  entries: {
    flex: 1,
    padding: 16,
    paddingRight: 8,
    gap: 2,
    justifyContent: "center",
  },
  // Wide enough for "People" on one line beside the two buttons on a
  // 360 pt wide phone.
  people: {
    flex: 1.7,
    padding: 12,
    justifyContent: "center",
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
});
