// 143 · Landlord notifications (LandlordNotifSettings.dc.html)
import type { AppError } from "@gatepass/api-client";
import { formatPhone } from "@gatepass/core";
import {
  AppText,
  Banner,
  HeaderBar,
  ListCard,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonListCard,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useSessionStore } from "@gatepass/mobile-shell";
import { useCallback, useState } from "react";
import {
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { PreferenceRow } from "../components/PreferenceRow";
import {
  useNotificationPreferences,
  useSaveNotificationPreferences,
} from "../hooks/useNotificationPreferences";
import { usePushPermissionDenied } from "../hooks/usePushPermissionDenied";
import {
  type NotificationPreferences,
  PREFERENCE_EVENT_ROWS,
  PREFERENCE_SECTIONS,
  type PreferenceChannel,
  type PreferenceEventRow,
  preferenceEventRowState,
  type PreferenceSectionKey,
  withChannelSwitched,
  withEventRowSwitched,
} from "../model/notificationPreferences";
import { analytics } from "../../../shared/analytics/analytics";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

const SECTION_TITLES: Record<PreferenceSectionKey, string> = {
  money: copy.s143.moneySection,
  tenants: copy.s143.tenantsSection,
  reminders: copy.s143.remindersSection,
};

/**
 * Which events the landlord hears about and on which channels. Every
 * switch saves at once and goes back when the save fails; there is no save
 * button. An alert the platform keeps on shows a lock instead of a switch.
 * Without an email on file the "Email" row leads to the profile (140).
 * Back returns to the previous screen, or to Settings (142).
 */
export function NotificationSettingsScreen() {
  const theme = useTheme();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openSettings);
  const showToast = useToast();
  const isOffline = useWritesDisabledOffline();
  const isPermissionDenied = usePushPermissionDenied();
  const accountEmail = useSessionStore((session) => session.user?.email);
  const accountPhone = useSessionStore(
    (session) => session.user?.phone ?? session.user?.phoneMasked,
  );
  const preferencesQuery = useNotificationPreferences();
  const reportSaveFailure = useCallback(
    (error: AppError) => {
      showToast(
        error.code === "PREFERENCE_LOCKED"
          ? copy.s143.preferenceLocked
          : copy.s143.saveFailed,
      );
    },
    [showToast],
  );
  const savePreferences = useSaveNotificationPreferences(reportSaveFailure);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const hasEmail = Boolean(accountEmail);

  function refresh() {
    setIsRefreshing(true);
    void preferencesQuery.refetch().finally(() => setIsRefreshing(false));
  }

  function renderEventRow(
    preferences: NotificationPreferences,
    row: PreferenceEventRow,
  ) {
    const rowCopy = copy.s143.events[row.key];
    const rowState = preferenceEventRowState(preferences, row);
    return (
      <PreferenceRow
        key={row.key}
        title={rowCopy.title}
        detail={rowCopy.detail}
        control={
          rowState.isLocked
            ? { kind: "locked", accessibilityHint: copy.s143.lockedRow }
            : {
                kind: "switch",
                isOn: rowState.isOn,
                isDisabled: isOffline,
                onChangeOn: (isOn) => {
                  analytics.track("lnd_notif_pref_changed", {
                    row: row.key,
                    on: isOn,
                  });
                  savePreferences.mutate(
                    withEventRowSwitched(preferences, row, isOn),
                  );
                },
              }
        }
      />
    );
  }

  function renderChannelRow(
    preferences: NotificationPreferences,
    channel: PreferenceChannel,
    title: string,
    detail: string | undefined,
  ) {
    return (
      <PreferenceRow
        key={channel}
        title={title}
        detail={detail}
        control={{
          kind: "switch",
          isOn: preferences.channels[channel],
          isDisabled: isOffline,
          onChangeOn: (isOn) => {
            analytics.track("lnd_notif_pref_changed", {
              row: channel,
              on: isOn,
            });
            savePreferences.mutate(
              withChannelSwitched(preferences, channel, isOn),
            );
          },
        }}
      />
    );
  }

  function renderContent() {
    const preferences = preferencesQuery.data;
    if (preferences === undefined) {
      if (preferencesQuery.isError) {
        return (
          <LoadFailedState
            error={preferencesQuery.error}
            onRetryPress={() => void preferencesQuery.refetch()}
            isRetrying={preferencesQuery.isFetching}
          />
        );
      }
      return (
        <SkeletonGroup accessibilityLabel={copy.s143.loading}>
          <SkeletonBlock height={14} width={64} shape="line" />
          <SkeletonListCard rowCount={4} />
          <SkeletonBlock height={14} width={64} shape="line" />
          <SkeletonListCard rowCount={3} />
        </SkeletonGroup>
      );
    }
    return (
      <>
        <StaleDataBanner
          error={preferencesQuery.error}
          dataUpdatedAt={preferencesQuery.dataUpdatedAt}
          onRetryPress={() => void preferencesQuery.refetch()}
        />
        <OfflineWriteNotice />
        {PREFERENCE_SECTIONS.map((section) => (
          <View key={section} style={styles.section}>
            <SectionEyebrow title={SECTION_TITLES[section]} />
            <ListCard accessibilityLabel={SECTION_TITLES[section]}>
              {PREFERENCE_EVENT_ROWS.filter(
                (row) => row.section === section,
              ).map((row) => renderEventRow(preferences, row))}
            </ListCard>
          </View>
        ))}
        <View style={styles.section}>
          <SectionEyebrow title={copy.s143.channelsSection} />
          <ListCard accessibilityLabel={copy.s143.channelsSection}>
            {renderChannelRow(
              preferences,
              "whatsapp",
              copy.s143.channels.whatsapp,
              accountPhone ? formatPhone(accountPhone) : undefined,
            )}
            {renderChannelRow(
              preferences,
              "sms",
              copy.s143.channels.sms,
              copy.s143.channels.smsDetail,
            )}
            {hasEmail ? (
              renderChannelRow(
                preferences,
                "email",
                copy.s143.channels.email,
                copy.s143.channels.emailDetail,
              )
            ) : (
              <PreferenceRow
                key="email"
                title={copy.s143.channels.email}
                detail={copy.s143.channels.emailMissing}
                control={{ kind: "link", onPress: destinations.openProfile }}
              />
            )}
          </ListCard>
        </View>
      </>
    );
  }

  return (
    <Screen isScrollable={false} contentStyle={fixedHeaderScreenStyle}>
      <HeaderBar
        title={copy.s143.title}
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
        {isPermissionDenied ? (
          <Banner tone="check">
            {copy.s143.permissionOff}{" "}
            <AppText
              variant="bodySmall"
              weight="bold"
              tone="check"
              accessibilityRole="link"
              onPress={() => void Linking.openSettings()}
              style={styles.inlineLink}
            >
              {copy.s143.openSettings}
            </AppText>
          </Banner>
        ) : null}
        {renderContent()}
      </ScrollView>
    </Screen>
  );
}

/** The small grey heading over a card: "Money", "Tenants", "Send me". */
function SectionEyebrow({ title }: { title: string }) {
  return (
    <AppText variant="eyebrow" tone="secondary" accessibilityRole="header">
      {title}
    </AppText>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: 16, paddingTop: 8, paddingBottom: 24 },
  section: { gap: 8 },
  inlineLink: { textDecorationLine: "underline" },
});
