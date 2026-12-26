// 142 · Settings (LandlordSettings.dc.html)
import { AppText, HeaderBar, ListCard, Screen } from "@gatepass/mobile-ui";
import { useSessionStore } from "@gatepass/mobile-shell";
import Constants from "expo-constants";
import { StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { passwordChangedAtOf } from "../../../shared/api/adapters";
import { copy } from "../../../shared/copy/en";
import { AccountRow } from "../components/AccountRow";
import { useCurrentDeviceLabel } from "../hooks/useCurrentDevice";
import { formatAge } from "../model/relativeAge";

/**
 * Settings hub: notifications (143), password (144), help (146), privacy
 * policy (147), "Your data" (not designed: data export and account
 * closure), terms (148) and the red "Sign out" row, which opens the sheet
 * 149 over this screen. Back → 137.
 */
export function SettingsScreen() {
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.leaveToAccount);
  const user = useSessionStore((session) => session.user);
  const deviceLabelQuery = useCurrentDeviceLabel();

  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : "";
  // Hidden until the date is known (gap G-14).
  const passwordChangedAt = passwordChangedAtOf(user);
  const passwordAge =
    passwordChangedAt === null ? null : formatAge(passwordChangedAt);
  const appVersion = Constants.expoConfig?.version;

  return (
    <Screen>
      <HeaderBar
        title={copy.s142.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <View style={styles.content}>
        <View style={styles.group}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.s142.preferences}
          </AppText>
          <ListCard accessibilityLabel={copy.s142.preferences}>
            <AccountRow
              icon="bell"
              title={copy.s142.notifications}
              subLine={copy.s142.notificationsDetail}
              onPress={() => destinations.openNotificationSettings()}
            />
            <AccountRow
              icon="lock"
              title={copy.s142.changePassword}
              subLine={
                passwordAge ? copy.s142.lastChanged(passwordAge) : undefined
              }
              onPress={() => destinations.openChangePassword()}
            />
          </ListCard>
        </View>
        <View style={styles.group}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.s142.supportAndLegal}
          </AppText>
          <ListCard accessibilityLabel={copy.s142.supportAndLegal}>
            <AccountRow
              icon="chat"
              title={copy.s142.help}
              subLine={copy.s142.helpDetail}
              onPress={() => destinations.openHelp()}
            />
            <AccountRow
              icon="shieldCheck"
              title={copy.s142.privacyPolicy}
              subLine={copy.s142.privacyPolicyDetail}
              onPress={() => destinations.openPrivacyPolicy()}
            />
            {/* Not drawn on 142: the data rights the platform serves. */}
            <AccountRow
              icon="download"
              title={copy.yourData.settingsRow}
              subLine={copy.yourData.settingsRowDetail}
              onPress={() => destinations.openYourData()}
            />
            <AccountRow
              icon="document"
              title={copy.s142.terms}
              subLine={copy.s142.termsDetail}
              onPress={() => destinations.openTerms()}
            />
          </ListCard>
        </View>
        <ListCard>
          <AccountRow
            icon="signOut"
            title={copy.s142.signOut}
            subLine={copy.s142.signedInAs(
              fullName,
              deviceLabelQuery.data ?? copy.s142.thisPhone,
            )}
            isDestructive
            onPress={() => destinations.openSignOutSheet()}
          />
        </ListCard>
        {appVersion ? (
          <AppText variant="meta" tone="secondary" align="center">
            {copy.s142.footer(appVersion)}
          </AppText>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  group: { gap: 8 },
});
