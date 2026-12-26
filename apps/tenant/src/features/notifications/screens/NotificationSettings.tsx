// 57 · Notifications (NotificationSettings.dc.html)
import { formatPhone } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Card,
  Footnote,
  HeaderBar,
  Screen,
  SkeletonGroup,
  SkeletonListCard,
  ToggleRow,
  useToast,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { analytics } from "../../../lib/analytics";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { can, useTenantContext } from "../../../lib/access";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import {
  useNotificationPreferences,
  useSaveNotificationPreferences,
} from "../hooks/useNotificationPreferences";
import {
  type NotificationPreferences,
  type PreferenceRow,
  type SendMeChannel,
  PREFERENCE_ROWS,
  isRowLocked,
  isRowOn,
  withChannelSwitched,
  withRowSwitched,
} from "../model/notificationMap";

/**
 * What the resident is told about and how: gate rows, money rows and the
 * "Send me" channels. Every switch saves at once and returns to where it
 * was if the platform refuses. Gate requests are always on. A household
 * member sees only the rows their permissions cover.
 */
export function NotificationSettings() {
  const navigation = useTenantNavigation();
  const showToast = useToast();
  const tenantContext = useTenantContext();
  const user = useSessionStore((session) => session.user);
  const preferencesQuery = useNotificationPreferences();
  const savePreferences = useSaveNotificationPreferences();
  const settingsCopy = copy.notifications.settings;
  const preferences = preferencesQuery.data;

  function save(changedPreferences: NotificationPreferences) {
    savePreferences.mutate(changedPreferences, {
      onError(thrownValue) {
        const appError = toAppError(thrownValue);
        showToast(
          appError.code === "PREFERENCE_LOCKED"
            ? settingsCopy.footnote
            : appError.isNetworkError
              ? generalErrorMessage(appError)
              : settingsCopy.saveFailed,
        );
      },
    });
  }

  const visibleRows = PREFERENCE_ROWS.filter((row) =>
    can(tenantContext, row.requiredAction),
  );
  const gateRows = visibleRows.filter((row) => row.section === "gate");
  const moneyRows = visibleRows.filter((row) => row.section === "money");
  const phoneText = user?.phone
    ? formatPhone(user.phone)
    : (user?.phoneMasked ?? "");
  const hasEmail = Boolean(user?.email);

  function renderRow(row: PreferenceRow, loaded: NotificationPreferences) {
    const isLocked = isRowLocked(loaded, row);
    return (
      <ToggleRow
        key={row.key}
        title={settingsCopy.rows[row.key].title}
        detail={settingsCopy.rows[row.key].detail}
        isOn={isRowOn(loaded, row)}
        isLocked={isLocked}
        onLockedPress={() => showToast(settingsCopy.footnote)}
        onChangeOn={(isOn) => {
          analytics.track("notification_pref_changed", {
            event_type: row.key,
            enabled: isOn,
          });
          save(withRowSwitched(loaded, row, isOn));
        }}
      />
    );
  }

  function renderChannel(
    channel: SendMeChannel,
    title: string,
    detail: string,
    loaded: NotificationPreferences,
    isDisabled = false,
  ) {
    return (
      <ToggleRow
        title={title}
        detail={detail}
        isOn={!isDisabled && loaded.channels[channel]}
        isDisabled={isDisabled}
        onChangeOn={(isOn) => {
          analytics.track("notification_pref_changed", {
            channel,
            enabled: isOn,
          });
          save(withChannelSwitched(loaded, channel, isOn));
        }}
      />
    );
  }

  return (
    <Screen>
      <HeaderBar
        title={settingsCopy.title}
        onBackPress={() => navigation.goBack()}
      />
      {preferences === undefined ? (
        preferencesQuery.isError ? (
          <LoadFailedState
            title={settingsCopy.errorTitle}
            error={preferencesQuery.error}
            onRetryPress={() => void preferencesQuery.refetch()}
            isRetrying={preferencesQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={settingsCopy.loadingLabel}>
            <View style={styles.content}>
              <SkeletonListCard rowCount={3} />
              <SkeletonListCard rowCount={3} />
              <SkeletonListCard rowCount={3} />
            </View>
          </SkeletonGroup>
        )
      ) : (
        <View style={styles.content}>
          {gateRows.length > 0 ? (
            <View style={styles.section}>
              <AppText variant="eyebrow" tone="secondary">
                {settingsCopy.gateEyebrow}
              </AppText>
              <Card>
                <View style={styles.rows}>
                  {gateRows.map((row) => renderRow(row, preferences))}
                </View>
              </Card>
            </View>
          ) : null}
          {moneyRows.length > 0 ? (
            <View style={styles.section}>
              <AppText variant="eyebrow" tone="secondary">
                {settingsCopy.moneyEyebrow}
              </AppText>
              <Card>
                <View style={styles.rows}>
                  {moneyRows.map((row) => renderRow(row, preferences))}
                </View>
              </Card>
            </View>
          ) : null}
          <View style={styles.section}>
            <AppText variant="eyebrow" tone="secondary">
              {settingsCopy.sendMeEyebrow}
            </AppText>
            <Card>
              <View style={styles.rows}>
                {renderChannel(
                  "whatsapp",
                  settingsCopy.whatsApp,
                  phoneText,
                  preferences,
                )}
                {renderChannel(
                  "sms",
                  settingsCopy.sms,
                  settingsCopy.smsDetail,
                  preferences,
                )}
                {renderChannel(
                  "email",
                  settingsCopy.email,
                  hasEmail
                    ? settingsCopy.emailDetail
                    : settingsCopy.emailMissing,
                  preferences,
                  !hasEmail,
                )}
              </View>
            </Card>
          </View>
          <Footnote icon="lock">{settingsCopy.footnote}</Footnote>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingBottom: 24 },
  section: { gap: 8 },
  rows: { gap: 12 },
});
