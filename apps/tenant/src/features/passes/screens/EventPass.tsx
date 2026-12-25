// 25 · Event pass (EventPass.dc.html)
import {
  formatDayAndDate,
  formatTimeRange,
  lagosDayKey,
} from "@gatepass/core";
import { useSubmissionKey } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  DateField,
  Footnote,
  HeaderBar,
  Icon,
  ListCard,
  ListRow,
  PickerField,
  Screen,
  SegmentedControl,
  Stepper,
  TextField,
  ToggleRow,
  useTheme,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useCan } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import { TimePickerSheet } from "../components/TimePickerSheet";
import { usePassHome } from "../hooks/usePassHome";
import { useCreatePass } from "../hooks/usePassMutations";
import { usePassOptions } from "../hooks/usePasses";
import {
  DEFAULT_GUEST_LIMIT,
  EVENT_NAME_MAXIMUM_LENGTH,
  type EventFormValues,
  type EventMode,
  MINIMUM_GUEST_LIMIT,
  clampGuestLimit,
  createEventPassRequest,
  eventWindow,
  guestListPeopleCount,
  initialEventFormValues,
} from "../model/eventForm";
import { passErrorMessage } from "../model/passErrors";
import { useEventGuestDraftStore } from "../state/eventGuestDraft";

const eventCopy = copy.staffAndEventPasses.event;
const guestListCopy = copy.staffAndEventPasses.guestList;

/**
 * Makes an event pass: one shared code counted at the gate up to the guest
 * limit, for anyone with the code or only the names on a guest list.
 * "Create event pass" opens the event's arrivals (26).
 */
export function EventPass() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"EventPass">();
  const theme = useTheme();
  const isOnline = useIsOnline();
  const passHome = usePassHome();
  const canManagePasses = useCan("passes.manage");
  const passOptionsQuery = usePassOptions();
  const createPass = useCreatePass();
  const { keyFor, renewKey } = useSubmissionKey();
  const guests = useEventGuestDraftStore((guestDraft) => guestDraft.guests);
  const clearGuests = useEventGuestDraftStore((guestDraft) => guestDraft.clear);
  const setDraftGuestLimit = useEventGuestDraftStore(
    (guestDraft) => guestDraft.setGuestLimit,
  );

  const guestsPerEvent = passOptionsQuery.data?.limits.guestsPerEvent;
  const [values, setValues] = useState<EventFormValues>(() =>
    initialEventFormValues(new Date(), { name: route.params?.name }),
  );
  const [isTimeSheetOpen, setTimeSheetOpen] = useState(false);
  const [hasTriedToSubmit, setTriedToSubmit] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isOverEstateLimit, setOverEstateLimit] = useState(false);

  // The estate's cap can arrive after the form opened with 25.
  const guestLimit = clampGuestLimit(values.guestLimit, guestsPerEvent);
  const noteForGate = route.params?.noteForGate ?? "";

  // A new event starts with an empty guest list.
  useEffect(() => {
    clearGuests();
    return clearGuests;
  }, [clearGuests]);
  useEffect(() => {
    setDraftGuestLimit(guestLimit);
  }, [guestLimit, setDraftGuestLimit]);

  function change(changes: Partial<EventFormValues>) {
    setFormError(null);
    setOverEstateLimit(false);
    setValues((currentValues) => ({ ...currentValues, ...changes }));
  }

  const trimmedName = values.name.trim();
  const nameError = !hasTriedToSubmit
    ? undefined
    : trimmedName.length === 0
      ? eventCopy.nameMissing
      : trimmedName.length > EVENT_NAME_MAXIMUM_LENGTH
        ? eventCopy.nameTooLong
        : undefined;
  const window = eventWindow(values);
  const endsNextDay =
    window !== null &&
    lagosDayKey(window.validUntil) !== lagosDayKey(window.validFrom);
  const guestPeopleCount = guestListPeopleCount(guests);

  function submit() {
    setTriedToSubmit(true);
    setFormError(null);
    setOverEstateLimit(false);
    if (
      trimmedName.length === 0 ||
      trimmedName.length > EVENT_NAME_MAXIMUM_LENGTH ||
      window === null
    ) {
      return;
    }
    if (window.validUntil.getTime() <= Date.now()) {
      setFormError(eventCopy.endInPast);
      return;
    }
    if (values.mode === "GUEST_LIST") {
      if (guests.length === 0) {
        setFormError(eventCopy.guestListEmpty);
        return;
      }
      if (guestPeopleCount > guestLimit) {
        setFormError(guestListCopy.overLimit(guestLimit));
        return;
      }
    }
    const request = createEventPassRequest(
      { ...values, guestLimit },
      window,
      guests,
      noteForGate,
    );
    createPass.mutate(
      { request, idempotencyKey: keyFor(request) },
      {
        onSuccess(createdPass) {
          renewKey();
          clearGuests();
          navigation.replace("EventLive", { passId: createdPass.id });
        },
        onError(thrownValue) {
          const appError = toAppError(thrownValue);
          if (appError.code === "IDEMPOTENCY_KEY_REUSED") {
            renewKey();
          }
          if (appError.code === "PASS_EVENT_LIMIT_EXCEEDED") {
            // The note under the form says the limit; point at the office.
            setOverEstateLimit(true);
            return;
          }
          setFormError(passErrorMessage(appError, passHome));
        },
      },
    );
  }

  const isBusy = createPass.isPending;
  const capNote =
    guestsPerEvent !== undefined && passHome.estateName
      ? eventCopy.capNote(passHome.estateName, guestsPerEvent)
      : undefined;

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          {!isOnline ? (
            <AppText variant="meta" tone="secondary" align="center">
              {copy.common.needsInternet}
            </AppText>
          ) : null}
          <Button
            label={eventCopy.create}
            isLoading={isBusy}
            disabled={!isOnline || !canManagePasses}
            onPress={submit}
          />
        </View>
      }
    >
      <HeaderBar
        title={eventCopy.title}
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.body}>
        <TextField
          label={eventCopy.nameLabel}
          placeholder={eventCopy.namePlaceholder}
          value={values.name}
          onChangeText={(name) => change({ name })}
          error={nameError}
          autoCapitalize="sentences"
          maxLength={EVENT_NAME_MAXIMUM_LENGTH}
          editable={!isBusy}
        />
        <View style={styles.when}>
          <View style={styles.whenField}>
            <DateField
              label={eventCopy.dateLabel}
              value={values.dayKey}
              onChangeValue={(dayKey) => change({ dayKey })}
              minimumDayKey={lagosDayKey(new Date())}
              isDisabled={isBusy}
              previousMonthAccessibilityLabel={eventCopy.previousMonth}
              nextMonthAccessibilityLabel={eventCopy.nextMonth}
            />
          </View>
          <View style={styles.whenField}>
            <PickerField
              label={eventCopy.timeLabel}
              value={
                window
                  ? formatTimeRange(window.validFrom, window.validUntil)
                  : undefined
              }
              detail={
                endsNextDay && window
                  ? eventCopy.nextDay(formatDayAndDate(window.validUntil))
                  : undefined
              }
              onPress={() => setTimeSheetOpen(true)}
              isDisabled={isBusy}
            />
          </View>
        </View>
        <ListCard>
          <View style={{ paddingHorizontal: theme.spacing.large }}>
            <Stepper
              label={eventCopy.guestLimitTitle}
              detail={eventCopy.guestLimitDetail}
              value={guestLimit}
              onChangeValue={(newGuestLimit) =>
                change({ guestLimit: newGuestLimit })
              }
              minimum={MINIMUM_GUEST_LIMIT}
              maximum={
                guestsPerEvent ?? Math.max(DEFAULT_GUEST_LIMIT, guestLimit)
              }
              decreaseAccessibilityLabel={eventCopy.fewerGuests}
              increaseAccessibilityLabel={eventCopy.moreGuests}
              isDisabled={isBusy}
            />
          </View>
        </ListCard>
        <View style={styles.section}>
          <AppText variant="eyebrow" tone="secondary">
            {eventCopy.whoLabel}
          </AppText>
          <SegmentedControl<EventMode>
            accessibilityLabel={eventCopy.whoLabel}
            options={[
              { value: "OPEN_CODE", label: eventCopy.modeOpen },
              { value: "GUEST_LIST", label: eventCopy.modeList },
            ]}
            value={values.mode}
            onChangeValue={(mode) => change({ mode })}
            isDisabled={isBusy}
          />
          <AppText variant="bodySmall" tone="secondary">
            {values.mode === "OPEN_CODE"
              ? eventCopy.modeOpenBody
              : eventCopy.modeListBody}
          </AppText>
          {values.mode === "GUEST_LIST" ? (
            <ListCard>
              <ListRow
                title={eventCopy.guestListRow}
                subtitle={
                  guests.length > 0
                    ? guestListCopy.total(guests.length, guestPeopleCount)
                    : eventCopy.guestListCount(0)
                }
                trailing={
                  <Icon
                    name="chevronRight"
                    size={theme.sizes.iconSmall}
                    color={theme.colors.textSecondary}
                  />
                }
                accessibilityLabel={`${eventCopy.guestListRow} · ${eventCopy.guestListCount(guests.length)}`}
                onPress={
                  isBusy ? undefined : () => navigation.navigate("EventGuestList")
                }
              />
            </ListCard>
          ) : null}
        </View>
        <ListCard>
          <View style={{ paddingHorizontal: theme.spacing.large }}>
            <ToggleRow
              title={eventCopy.drivingTitle}
              detail={eventCopy.drivingDetail}
              isOn={values.guestsDriving}
              onChangeOn={(guestsDriving) => change({ guestsDriving })}
              isDisabled={isBusy}
            />
          </View>
        </ListCard>
        {isOverEstateLimit ? (
          <Banner
            tone="deny"
            announce="alert"
            message={[capNote, eventCopy.contactOffice]
              .filter(Boolean)
              .join(" ")}
          />
        ) : capNote ? (
          <Footnote icon="info">{capNote}</Footnote>
        ) : null}
        {formError ? (
          <Banner tone="deny" announce="alert" message={formError} />
        ) : null}
      </View>
      <TimePickerSheet
        isOpen={isTimeSheetOpen}
        onClose={() => setTimeSheetOpen(false)}
        title={eventCopy.timeTitle}
        times={[
          { label: eventCopy.from, minutesOfDay: values.fromMinutes },
          { label: eventCopy.until, minutesOfDay: values.untilMinutes },
        ]}
        noteFor={([fromMinutes, untilMinutes]) => {
          const chosenWindow =
            fromMinutes === undefined || untilMinutes === undefined
              ? null
              : eventWindow({ ...values, fromMinutes, untilMinutes });
          return chosenWindow !== null &&
            lagosDayKey(chosenWindow.validUntil) !==
              lagosDayKey(chosenWindow.validFrom)
            ? eventCopy.nextDay(formatDayAndDate(chosenWindow.validUntil))
            : undefined;
        }}
        setLabel={eventCopy.setTime}
        onSet={([fromMinutes, untilMinutes]) => {
          if (fromMinutes !== undefined && untilMinutes !== undefined) {
            change({ fromMinutes, untilMinutes });
          }
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 16 },
  when: { flexDirection: "row", gap: 12 },
  whenField: { flex: 1 },
  section: { gap: 10 },
  footer: { gap: 8 },
});
