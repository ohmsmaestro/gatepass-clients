// Not designed (G-03) · "When" sheet, opened by "Change" on 19 · New pass (NewPass.dc.html) and "Edit time" on 20 · Pass ready to share (PassShare.dc.html)
import { formatDayAndDate, lagosDayKey } from "@gatepass/core";
import {
  AppText,
  Banner,
  BottomSheetPanel,
  Button,
  ChipGroup,
  RadioCardList,
  SkeletonBlock,
  SkeletonGroup,
  WheelPicker,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import { useUpdatePass } from "../hooks/usePassMutations";
import { usePass, usePassOptions } from "../hooks/usePasses";
import { passErrorMessage } from "../model/passErrors";
import {
  type PassWindow,
  type PassWindowParts,
  TIME_STEP_MINUTES,
  deliveryWindowChoices,
  partsToWindow,
  windowDayChoices,
  windowProblem,
  windowToParts,
} from "../model/passWindow";
import type { Pass } from "../model/passView";
import { type WhenDraft, useWhenDraftStore } from "../state/whenDraft";

const HOURS_PER_HALF_DAY = 12;
const MINUTES_PER_HOUR = 60;

const HOUR_OPTIONS = Array.from({ length: HOURS_PER_HALF_DAY }, (_unused, position) => {
  const hour = position + 1;
  return { value: hour, label: String(hour) };
});
const MINUTE_OPTIONS = Array.from(
  { length: MINUTES_PER_HOUR / TIME_STEP_MINUTES },
  (_unused, position) => {
    const minute = position * TIME_STEP_MINUTES;
    return { value: minute, label: String(minute).padStart(2, "0") };
  },
);
const PERIOD_OPTIONS = [
  { value: "am" as const, label: copy.passes.whenSheet.am },
  { value: "pm" as const, label: copy.passes.whenSheet.pm },
];

/** Minutes since midnight as the three wheel values. */
function wheelValues(minutesOfDay: number): {
  hour: number;
  minute: number;
  period: "am" | "pm";
} {
  const hour24 = Math.floor(minutesOfDay / MINUTES_PER_HOUR) % 24;
  // A time between steps (an extended or edited pass) snaps to the step below.
  const minute =
    Math.floor((minutesOfDay % MINUTES_PER_HOUR) / TIME_STEP_MINUTES) *
    TIME_STEP_MINUTES;
  return {
    hour: hour24 % HOURS_PER_HALF_DAY === 0 ? HOURS_PER_HALF_DAY : hour24 % HOURS_PER_HALF_DAY,
    minute,
    period: hour24 >= HOURS_PER_HALF_DAY ? "pm" : "am",
  };
}

function minutesOfDayFrom(hour: number, minute: number, period: "am" | "pm"): number {
  const hour24 = (hour % HOURS_PER_HALF_DAY) + (period === "pm" ? HOURS_PER_HALF_DAY : 0);
  return hour24 * MINUTES_PER_HOUR + minute;
}

/**
 * The time of a pass. For a pass being made the sheet edits the draft of
 * the New pass sheet; with `passId` ("Edit time") "Set time" saves to the
 * platform, which re-signs the pass so the QR is redrawn.
 */
export function WhenSheet() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"WhenSheet">();
  const passId = route.params?.passId;
  const draft = useWhenDraftStore((whenDraft) => whenDraft.draft);
  const passQuery = usePass(passId);
  const close = () => navigation.goBack();

  if (passId !== undefined) {
    if (passQuery.data) {
      return (
        <WhenEditor
          // A changed version is a pass someone else edited: start over.
          key={passQuery.data.version}
          initial={{
            type: "GUEST",
            window: {
              validFrom: new Date(passQuery.data.validFrom),
              validUntil: new Date(passQuery.data.validUntil),
            },
            deliveryWindowMinutes: 0,
          }}
          pass={passQuery.data}
          onClose={close}
        />
      );
    }
    return (
      <BottomSheetPanel title={copy.passes.whenSheet.title} onClose={close}>
        {passQuery.isError ? (
          <LoadFailedState
            error={passQuery.error}
            onRetryPress={() => void passQuery.refetch()}
            isRetrying={passQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.passes.newPass.loadingLabel}>
            <SkeletonBlock height={180} shape="card" />
          </SkeletonGroup>
        )}
      </BottomSheetPanel>
    );
  }

  if (draft === null) {
    // Opened bare (design preview): a guest pass from now.
    return (
      <WhenEditor
        initial={{
          type: "GUEST",
          window: {
            validFrom: new Date(),
            validUntil: new Date(Date.now() + 4 * 60 * 60_000),
          },
          deliveryWindowMinutes: 30,
        }}
        onClose={close}
      />
    );
  }
  return <WhenEditor initial={draft} onClose={close} />;
}

interface WhenEditorProps {
  initial: WhenDraft;
  /** The existing pass being re-timed; absent for a pass being made. */
  pass?: Pass;
  onClose: () => void;
}

function WhenEditor({ initial, pass, onClose }: WhenEditorProps) {
  const theme = useTheme();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const tenantContext = useTenantContext();
  const passOptionsQuery = usePassOptions();
  const updatePass = useUpdatePass();
  const finishWith = useWhenDraftStore((whenDraft) => whenDraft.finishWith);
  const limits = passOptionsQuery.data?.limits;
  const estateName = tenantContext?.estateName ?? "";

  const [openedAt] = useState(() => new Date());
  const [parts, setParts] = useState<PassWindowParts>(() =>
    windowToParts(initial.window),
  );
  const [deliveryMinutes, setDeliveryMinutes] = useState(
    initial.deliveryWindowMinutes,
  );
  const [problem, setProblem] = useState<string | null>(null);

  const isDelivery = initial.type === "DELIVERY";
  const isSavingToPlatform = pass !== undefined;
  const dayChoices = windowDayChoices(openedAt, limits?.longestGuestPassHours);
  const dayOptions = dayChoices.some((choice) => choice.dayKey === parts.dayKey)
    ? dayChoices
    : [
        // A pass that started on a day no longer on offer keeps its day.
        {
          dayKey: parts.dayKey,
          label: formatDayAndDate(initial.window.validFrom),
        },
        ...dayChoices,
      ];
  const window = partsToWindow(parts);
  const endsNextDay =
    window !== null &&
    lagosDayKey(window.validUntil) !== lagosDayKey(window.validFrom);

  function changeParts(changes: Partial<PassWindowParts>) {
    setProblem(null);
    setParts((currentParts) => ({ ...currentParts, ...changes }));
  }

  function setTime() {
    if (isDelivery) {
      finishWith({ ...initial, deliveryWindowMinutes: deliveryMinutes });
      onClose();
      return;
    }
    if (window === null) {
      return;
    }
    const foundProblem = windowProblem(
      window,
      new Date(),
      limits?.longestGuestPassHours,
      estateName,
    );
    if (foundProblem !== null) {
      setProblem(foundProblem);
      return;
    }
    if (pass === undefined) {
      finishWith({ ...initial, window });
      onClose();
      return;
    }
    save(pass, window);
  }

  function save(existingPass: Pass, newWindow: PassWindow) {
    updatePass.mutate(
      {
        passId: existingPass.id,
        version: existingPass.version,
        changes: {
          validFrom: newWindow.validFrom.toISOString(),
          validUntil: newWindow.validUntil.toISOString(),
        },
      },
      {
        onSuccess() {
          showToast(copy.passes.whenSheet.timeSaved);
          onClose();
        },
        onError(thrownValue) {
          setProblem(
            passErrorMessage(toAppError(thrownValue), {
              unitLabel: tenantContext?.unitLabel ?? "",
              estateName,
            }),
          );
        },
      },
    );
  }

  return (
    <BottomSheetPanel
      title={copy.passes.whenSheet.title}
      onClose={onClose}
      isDismissible={!updatePass.isPending}
    >
      <View style={styles.content}>
        {isDelivery ? (
          <RadioCardList
            accessibilityLabel={copy.passes.whenSheet.deliveryLabel}
            options={deliveryWindowChoices(limits?.deliveryWindowMinutes).map(
              (windowMinutes) => ({
                value: String(windowMinutes),
                label: copy.passes.newPass.when.nextMinutes(windowMinutes),
              }),
            )}
            value={String(deliveryMinutes)}
            onChangeValue={(windowMinutes) =>
              setDeliveryMinutes(Number(windowMinutes))
            }
          />
        ) : (
          <>
            <ChipGroup
              accessibilityLabel={copy.passes.whenSheet.dayLabel}
              options={dayOptions.map((choice) => ({
                value: choice.dayKey,
                label: choice.label,
              }))}
              value={parts.dayKey}
              onChangeValue={(dayKey) => changeParts({ dayKey })}
              isDisabled={updatePass.isPending}
            />
            <View style={styles.wheels}>
              <TimeWheels
                label={copy.passes.whenSheet.from}
                minutesOfDay={parts.fromMinutes}
                onChangeMinutes={(fromMinutes) => changeParts({ fromMinutes })}
                isDisabled={updatePass.isPending}
              />
              <TimeWheels
                label={copy.passes.whenSheet.until}
                minutesOfDay={parts.untilMinutes}
                onChangeMinutes={(untilMinutes) =>
                  changeParts({ untilMinutes })
                }
                isDisabled={updatePass.isPending}
              />
            </View>
            {endsNextDay && window ? (
              <AppText variant="meta" tone="secondary" align="center">
                {copy.passes.whenSheet.nextDay(
                  formatDayAndDate(window.validUntil),
                )}
              </AppText>
            ) : null}
          </>
        )}
        {problem ? (
          <Banner tone="deny" announce="alert" message={problem} />
        ) : null}
        {isSavingToPlatform && !isOnline ? (
          <AppText
            variant="meta"
            tone="secondary"
            align="center"
            style={{ marginBottom: -theme.spacing.small }}
          >
            {copy.common.needsInternet}
          </AppText>
        ) : null}
        <Button
          label={copy.passes.whenSheet.setTime}
          isLoading={updatePass.isPending}
          disabled={isSavingToPlatform && !isOnline}
          onPress={setTime}
        />
      </View>
    </BottomSheetPanel>
  );
}

interface TimeWheelsProps {
  label: string;
  minutesOfDay: number;
  onChangeMinutes: (minutesOfDay: number) => void;
  isDisabled: boolean;
}

/** Hour, minute (5-minute steps) and am / pm wheels of one time. */
function TimeWheels({
  label,
  minutesOfDay,
  onChangeMinutes,
  isDisabled,
}: TimeWheelsProps) {
  const { hour, minute, period } = wheelValues(minutesOfDay);
  return (
    <View style={styles.time}>
      <AppText variant="label" tone="label" align="center">
        {label}
      </AppText>
      <View style={styles.timeWheels}>
        <View style={styles.wheel}>
          <WheelPicker
            accessibilityLabel={copy.passes.whenSheet.hourLabel(label)}
            options={HOUR_OPTIONS}
            value={hour}
            onChangeValue={(newHour) =>
              onChangeMinutes(minutesOfDayFrom(newHour, minute, period))
            }
            isDisabled={isDisabled}
          />
        </View>
        <View style={styles.wheel}>
          <WheelPicker
            accessibilityLabel={copy.passes.whenSheet.minuteLabel(label)}
            options={MINUTE_OPTIONS}
            value={minute}
            onChangeValue={(newMinute) =>
              onChangeMinutes(minutesOfDayFrom(hour, newMinute, period))
            }
            isDisabled={isDisabled}
          />
        </View>
        <View style={styles.wheel}>
          <WheelPicker
            accessibilityLabel={copy.passes.whenSheet.periodLabel(label)}
            options={PERIOD_OPTIONS}
            value={period}
            onChangeValue={(newPeriod) =>
              onChangeMinutes(minutesOfDayFrom(hour, minute, newPeriod))
            }
            isDisabled={isDisabled}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 8 },
  wheels: { flexDirection: "row", gap: 16 },
  time: { flex: 1, gap: 6 },
  timeWheels: { flexDirection: "row", gap: 4 },
  wheel: { flex: 1 },
});
