// 126 · Automatic reminders (AutoReminders.dc.html)
import type { Schema } from "@gatepass/api-client";
import {
  AppText,
  Banner,
  Button,
  Card,
  EmptyState,
  Footnote,
  HeaderBar,
  MessageBubble,
  Screen,
  SegmentedControl,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
  ToggleRow,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { Children, type ReactNode, useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordNavigation } from "../../../navigation/types";
import { useCan } from "../../../shared/access/can";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { useUnsavedChangesPrompt } from "../../../shared/states/useUnsavedChangesPrompt";
import { ReminderLogCard } from "../components/ReminderLogCard";
import { RemindersHero } from "../components/RemindersHero";
import { useSaveReminderSettings } from "../hooks/useReminderMutations";
import {
  useOccupiedUnitCount,
  useRecentReminders,
  useReminderSettings,
} from "../hooks/useReminderQueries";
import { reminderLogRows } from "../model/reminderLog";
import {
  DAYS_BEFORE_PRESETS,
  type DaysBeforePreset,
  REMINDER_CHANNELS,
  type ReminderChannel,
  type ReminderSchedule,
  type ReminderTone,
  isSameReminderSchedule,
  landlordSummaryAfterDaysOf,
  lateEveryDaysOf,
  reminderHero,
  reminderPreview,
  reminderScheduleFromSettings,
  reminderSettingsRequest,
  selectedChannels,
} from "../model/reminderSchedule";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

type ReminderSettings = Schema<"LandlordReminderSettingsResponse">;

const TONE_OPTIONS: readonly { value: ReminderTone; label: string }[] = [
  { value: "FRIENDLY", label: copy.s126.toneOption.FRIENDLY },
  { value: "FIRM", label: copy.s126.toneOption.FIRM },
];

const CHANNEL_DETAILS: Partial<Record<ReminderChannel, string>> = {
  SMS: copy.s126.smsDetail,
  EMAIL: copy.s126.emailDetail,
};

/**
 * The one reminder schedule of all the landlord's tenants: when to remind
 * before the due date and after it, by which channels and in which tone,
 * with a preview of the message and the reminders sent lately. "Save
 * schedule" replaces the screen with 127. Landlord only: for anyone else
 * the switches are locked and there is nothing to save.
 */
export function RemindersScreen() {
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openAccount);
  const canManage = useCan("reminders.manage");
  const settingsQuery = useReminderSettings();

  if (settingsQuery.data !== undefined) {
    return (
      <RemindersForm
        settings={settingsQuery.data}
        refreshError={settingsQuery.error}
        settingsUpdatedAt={settingsQuery.dataUpdatedAt}
        canManage={canManage}
        onRefreshSettings={() => settingsQuery.refetch()}
      />
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={copy.s126.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      {settingsQuery.isError ? (
        <LoadFailedState
          error={settingsQuery.error}
          onRetryPress={() => void settingsQuery.refetch()}
          isRetrying={settingsQuery.isFetching}
        />
      ) : (
        <SkeletonGroup accessibilityLabel={copy.s126.loading}>
          <SkeletonHero height={168} />
          <SkeletonListCard rowCount={5} />
          <SkeletonListCard rowCount={2} />
          <SkeletonListCard rowCount={4} />
          <SkeletonBlock height={48} shape="card" />
        </SkeletonGroup>
      )}
    </Screen>
  );
}

interface RemindersFormProps {
  /** `null` when nothing is saved yet: the designed defaults. */
  settings: ReminderSettings | null;
  /** The error of the last refresh, shown above the saved schedule. */
  refreshError: unknown;
  settingsUpdatedAt: number;
  /** Without `reminders.manage` the schedule is shown read-only. */
  canManage: boolean;
  onRefreshSettings: () => Promise<unknown>;
}

function RemindersForm({
  settings,
  refreshError,
  settingsUpdatedAt,
  canManage,
  onRefreshSettings,
}: RemindersFormProps) {
  const theme = useTheme();
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openAccount);
  const showToast = useToast();
  const isOffline = useWritesDisabledOffline();
  const saveSettings = useSaveReminderSettings();
  const recentRemindersQuery = useRecentReminders();
  // Only without saved statistics (SYSTEM_DESIGN gap G-11).
  const occupiedUnitCount = useOccupiedUnitCount(settings === null);
  const [savedSchedule] = useState(() =>
    reminderScheduleFromSettings(settings),
  );
  const [schedule, setSchedule] = useState<ReminderSchedule>(savedSchedule);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const isSaving = saveSettings.isPending;
  const hasUnsavedChanges = !isSameReminderSchedule(schedule, savedSchedule);
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    hasUnsavedChanges && !isSaving,
  );
  const hasNoChannel = selectedChannels(schedule).length === 0;
  const isLocked = !canManage || isSaving;
  const hero = reminderHero(settings?.stats ?? null, occupiedUnitCount);
  const logRows = useMemo(
    () => reminderLogRows(recentRemindersQuery.data ?? []),
    [recentRemindersQuery.data],
  );

  function refresh() {
    setIsRefreshing(true);
    void Promise.all([
      onRefreshSettings(),
      recentRemindersQuery.refetch(),
    ]).finally(() => setIsRefreshing(false));
  }

  function setDaysBefore(dayCount: DaysBeforePreset, isOn: boolean) {
    setSchedule((currentSchedule) => ({
      ...currentSchedule,
      daysBefore: { ...currentSchedule.daysBefore, [dayCount]: isOn },
    }));
  }

  function setChannel(channel: ReminderChannel, isOn: boolean) {
    setSchedule((currentSchedule) => ({
      ...currentSchedule,
      channels: { ...currentSchedule.channels, [channel]: isOn },
    }));
  }

  function save() {
    saveSettings.mutate(
      {
        settings: reminderSettingsRequest(schedule, settings),
        version: settings?.version ?? null,
      },
      {
        onSuccess(savedSettings) {
          allowLeaving();
          navigation.replace("RemindersSaved", {
            daysBefore: savedSettings.daysBefore,
            onDueDate: savedSettings.onDueDate,
            lateEveryDays: savedSettings.lateEveryDays,
            landlordSummaryAfterDays: savedSettings.landlordSummaryAfterDays,
            channels: savedSettings.channels,
          });
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "CONFLICT_STALE_VERSION") {
            // Saved elsewhere meanwhile: the next save carries the new version.
            showToast(copy.states.staleVersion);
            void onRefreshSettings();
            return;
          }
          showToast(
            error.isNetworkError
              ? copy.states.offlineWrite
              : generalErrorMessage(error),
          );
        },
      },
    );
  }

  return (
    <Screen
      isScrollable={false}
      contentStyle={fixedHeaderScreenStyle}
      footer={
        canManage ? (
          <View style={styles.footer}>
            {hasNoChannel ? (
              <Banner
                tone="check"
                variant="row"
                announce="alert"
                message={copy.s126.chooseChannel}
              />
            ) : null}
            <OfflineWriteNotice />
            <Button
              label={copy.s126.save}
              disabled={hasNoChannel || isOffline}
              isLoading={isSaving}
              onPress={save}
            />
          </View>
        ) : undefined
      }
    >
      <HeaderBar
        title={copy.s126.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        <StaleDataBanner
          error={refreshError}
          dataUpdatedAt={settingsUpdatedAt}
          onRetryPress={() => void onRefreshSettings()}
        />
        <RemindersHero hero={hero} />

        <ToggleSection title={copy.s126.beforeDue}>
          {DAYS_BEFORE_PRESETS.map((dayCount) => (
            <ToggleRow
              key={dayCount}
              title={copy.s126.daysBefore(dayCount)}
              isOn={schedule.daysBefore[dayCount]}
              onChangeOn={(isOn) => setDaysBefore(dayCount, isOn)}
              isDisabled={isLocked}
            />
          ))}
          <ToggleRow
            title={copy.s126.onDueDate}
            isOn={schedule.onDueDate}
            onChangeOn={(isOn) =>
              setSchedule((currentSchedule) => ({
                ...currentSchedule,
                onDueDate: isOn,
              }))
            }
            isDisabled={isLocked}
          />
        </ToggleSection>

        <ToggleSection title={copy.s126.ifLate}>
          <ToggleRow
            title={copy.s126.remindEvery(lateEveryDaysOf(settings))}
            detail={copy.s126.remindEveryDetail}
            isOn={schedule.lateReminders}
            onChangeOn={(isOn) =>
              setSchedule((currentSchedule) => ({
                ...currentSchedule,
                lateReminders: isOn,
              }))
            }
            isDisabled={isLocked}
          />
          <ToggleRow
            title={copy.s126.tellMeAfter(landlordSummaryAfterDaysOf(settings))}
            detail={copy.s126.tellMeAfterDetail}
            isOn={schedule.landlordSummary}
            onChangeOn={(isOn) =>
              setSchedule((currentSchedule) => ({
                ...currentSchedule,
                landlordSummary: isOn,
              }))
            }
            isDisabled={isLocked}
          />
        </ToggleSection>

        <ToggleSection title={copy.s126.sendBy}>
          {REMINDER_CHANNELS.map((channel) => (
            <ToggleRow
              key={channel}
              title={copy.s126.channel[channel]}
              detail={CHANNEL_DETAILS[channel]}
              isOn={schedule.channels[channel]}
              onChangeOn={(isOn) => setChannel(channel, isOn)}
              isDisabled={isLocked}
            />
          ))}
        </ToggleSection>

        <View style={styles.section}>
          <AppText variant="label" weight="semiBold" tone="label">
            {copy.s126.tone}
            <AppText variant="label" tone="deny">
              {" *"}
            </AppText>
          </AppText>
          <SegmentedControl<ReminderTone>
            accessibilityLabel={copy.s126.tone}
            options={TONE_OPTIONS}
            value={schedule.tone}
            isDisabled={isLocked}
            onChangeValue={(tone) =>
              setSchedule((currentSchedule) => ({ ...currentSchedule, tone }))
            }
          />
        </View>

        <View style={styles.section}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.s126.preview}
          </AppText>
          <MessageBubble>
            {reminderPreview(settings?.templates ?? null, schedule.tone)}
          </MessageBubble>
        </View>

        <View style={styles.section}>
          <View style={styles.logHeading}>
            <AppText variant="eyebrow" tone="secondary">
              {copy.s126.recentlySent}
            </AppText>
            <AppText variant="meta" tone="secondary">
              {copy.s126.automatic}
            </AppText>
          </View>
          {recentRemindersQuery.data !== undefined ? (
            <ReminderLogCard rows={logRows} />
          ) : recentRemindersQuery.isError ? (
            <EmptyState
              variant="inline"
              title={copy.states.errorBody}
              action={{
                label: copy.common.tryAgain,
                onPress: () => void recentRemindersQuery.refetch(),
              }}
            />
          ) : (
            <SkeletonListCard rowCount={3} />
          )}
        </View>

        <Footnote icon="shieldCheck">{copy.s126.note}</Footnote>
      </ScrollView>
      {unsavedChangesPrompt}
    </Screen>
  );
}

interface ToggleSectionProps {
  /** The eyebrow above the card. */
  title: string;
  /** The `ToggleRow`s of the card. */
  children: ReactNode;
}

/** An eyebrow and a card of switches, with a hairline between the rows. */
function ToggleSection({ title, children }: ToggleSectionProps) {
  const theme = useTheme();
  return (
    <View style={styles.section}>
      <AppText variant="eyebrow" tone="secondary">
        {title}
      </AppText>
      <Card isPadded={false}>
        {Children.toArray(children).map((toggleRow, rowPosition) => (
          <View
            key={rowPosition}
            style={[
              styles.toggle,
              rowPosition > 0 && {
                borderTopWidth: 1,
                borderTopColor: theme.colors.hairline,
              },
            ]}
          >
            {toggleRow}
          </View>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: 20, paddingTop: 8, paddingBottom: 24 },
  section: { gap: 8 },
  toggle: { paddingHorizontal: 16, paddingVertical: 14 },
  logHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  footer: { gap: 8 },
});
