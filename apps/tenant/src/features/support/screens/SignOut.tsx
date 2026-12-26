// 66 · Sign out (SignOut.dc.html)
import { firstNameOf, maskPhone } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Avatar,
  Banner,
  BottomSheetPanel,
  Button,
  Icon,
  ListCard,
  ListRow,
  initialsOf,
  useTheme,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useTenantContext } from "../../../lib/access";
import { useOfflinePassQueue, usePasses } from "../../passes/shared";
import { useSignOutSheet } from "../hooks/useSignOutSheet";
import { activePassNames } from "../model/signOutView";

const BADGE_DIAMETER = 22;

/**
 * The sign-out sheet over the current screen: what keeps working (active
 * passes, saved receipts), what stops (alerts on this phone), "Stay signed
 * in" and "Sign out". Passes made offline that have not synced are named
 * first, and the button reads "Sign out anyway".
 */
export function SignOut() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const user = useSessionStore((session) => session.user);
  const tenantContext = useTenantContext();
  const activePassesQuery = usePasses("ACTIVE", {
    isEnabled: tenantContext !== null,
  });
  const unsyncedPassCount = useOfflinePassQueue().filter(
    (queuedPass) => queuedPass.state !== "REJECTED",
  ).length;
  const { signOut, isSigningOut } = useSignOutSheet(unsyncedPassCount);

  const sheetCopy = copy.profile.signOut;
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : "";
  const firstName = user ? firstNameOf(user.firstName) : "";
  const phoneMasked =
    user?.phoneMasked ?? (user?.phone ? maskPhone(user.phone) : "");
  const accountLine =
    tenantContext !== null && phoneMasked
      ? sheetCopy.accountLine(
          phoneMasked,
          tenantContext.unitLabel,
          tenantContext.estateName,
        )
      : phoneMasked;

  const firstPage = activePassesQuery.data?.pages[0];
  const activePassCount = firstPage?.summary.active ?? 0;
  const { names, moreCount } = activePassNames(
    firstPage?.items ?? [],
    activePassCount,
  );

  return (
    <BottomSheetPanel
      onClose={() => navigation.goBack()}
      isDismissible={!isSigningOut}
    >
      <View accessibilityLabel={sheetCopy.sheetLabel} style={styles.content}>
        <View style={styles.identity}>
          <View>
            <Avatar initials={initialsOf(fullName)} tone="dark" dimension="large" />
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: theme.colors.status.deny.solid,
                  borderColor: theme.colors.surface,
                },
              ]}
            >
              <Icon name="signOut" size={12} color={theme.colors.surface} />
            </View>
          </View>
          <AppText variant="heading" align="center" accessibilityRole="header">
            {firstName ? sheetCopy.heading(firstName) : sheetCopy.headingNoName}
          </AppText>
          {accountLine ? (
            <AppText variant="bodySmall" tone="secondary" align="center">
              {accountLine}
            </AppText>
          ) : null}
        </View>

        {unsyncedPassCount > 0 ? (
          <Banner
            tone="deny"
            icon="warning"
            announce="alert"
            message={sheetCopy.unsyncedPasses(unsyncedPassCount)}
          />
        ) : null}

        <View style={styles.keeps}>
          <AppText variant="eyebrow" tone="secondary">
            {sheetCopy.keepsWorkingHeading}
          </AppText>
          <ListCard accessibilityLabel={sheetCopy.keepsWorkingHeading}>
            {activePassCount > 0 ? (
              <ListRow
                leading={<KeepsTile icon="ticket" />}
                title={sheetCopy.activePassesTitle(activePassCount)}
                subtitle={sheetCopy.activePassesDetail(names, moreCount)}
              />
            ) : null}
            <ListRow
              leading={<KeepsTile icon="receipt" />}
              title={sheetCopy.receiptsTitle}
              subtitle={sheetCopy.receiptsDetail}
            />
          </ListCard>
        </View>

        <Banner tone="check" icon="bell" message={sheetCopy.alertsStop} />

        <View style={styles.actions}>
          <View style={styles.action}>
            <Button
              label={sheetCopy.staySignedIn}
              variant="secondary"
              disabled={isSigningOut}
              onPress={() => navigation.goBack()}
            />
          </View>
          <View style={styles.action}>
            <Button
              label={
                unsyncedPassCount > 0
                  ? sheetCopy.signOutAnyway
                  : sheetCopy.signOut
              }
              variant="destructive"
              isLoading={isSigningOut}
              onPress={signOut}
            />
          </View>
        </View>

        <AppText variant="meta" tone="secondary" align="center">
          {sheetCopy.footnote}
        </AppText>
      </View>
    </BottomSheetPanel>
  );
}

function KeepsTile({ icon }: { icon: "ticket" | "receipt" }) {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.tile,
        {
          borderRadius: theme.radii.tile,
          backgroundColor: theme.colors.status.allow.background,
        },
      ]}
    >
      <Icon name={icon} size={20} color={theme.colors.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 8 },
  identity: { alignItems: "center", gap: 8 },
  badge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: BADGE_DIAMETER,
    height: BADGE_DIAMETER,
    borderRadius: BADGE_DIAMETER / 2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  keeps: { gap: 8 },
  actions: { flexDirection: "row", gap: 10 },
  action: { flex: 1 },
  tile: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
});
