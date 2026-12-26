// 149 · Sign out (LandlordSignOut.dc.html)
import { maskPhone } from "@gatepass/core";
import {
  AppText,
  Banner,
  BottomSheetPanel,
  Button,
  Icon,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useSessionStore } from "@gatepass/mobile-shell";
import { StyleSheet, View } from "react-native";
import { useLandlordNavigation } from "../../../navigation/types";
import { useLandlordContext } from "../../../shared/access/can";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { useSignOut } from "../../auth";
import { ProfileAvatar } from "../components/ProfileAvatar";
import { useSignOutSummary } from "../hooks/useSignOutSummary";
import { analytics } from "../../../shared/analytics/analytics";

const PROFILE_AVATAR_EDGE_LENGTH = 64;
const SIGN_OUT_BADGE_EDGE_LENGTH = 28;

/**
 * Sign-out confirmation, a sheet over 142. It says what keeps running
 * (from saved data; left out for a caretaker) and that alerts stop on
 * this phone. "Stay signed in" and the scrim go back to 142. "Sign out"
 * ends the session on the platform and wipes the phone, whatever the
 * network answers; the root navigator then shows 100 · Landlord sign in.
 */
export function SignOutSheetScreen() {
  const theme = useTheme();
  const navigation = useLandlordNavigation();
  const showToast = useToast();
  const user = useSessionStore((session) => session.user);
  const landlordContext = useLandlordContext();
  const keepsRunning = useSignOutSummary();
  const signOut = useSignOut();
  const isSigningOut = signOut.isPending;

  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : "";
  const maskedPhone =
    user?.phoneMasked ?? (user?.phone ? maskPhone(user.phone) : "");

  const confirmSignOut = () => {
    signOut.mutate(undefined, {
      onError(thrownValue) {
        showToast(generalErrorMessage(toAppError(thrownValue)));
      },
    });
  };

  return (
    <BottomSheetPanel onClose={navigation.goBack} isDismissible={!isSigningOut}>
      <View accessibilityLabel={copy.s149.sheetLabel} style={styles.content}>
        <View style={styles.identity}>
          <ProfileAvatar
            fullName={fullName}
            photoUri={user?.photoUrl}
            edgeLength={PROFILE_AVATAR_EDGE_LENGTH}
            badge={
              <View
                style={[
                  styles.badge,
                  {
                    backgroundColor: theme.colors.status.deny.solid,
                    borderColor: theme.colors.surface,
                  },
                ]}
              >
                <Icon name="signOut" size={14} color={theme.colors.surface} />
              </View>
            }
          />
          <AppText variant="heading" align="center" accessibilityRole="header">
            {copy.s149.heading(user?.firstName ?? "")}
          </AppText>
          <AppText variant="bodySmall" tone="secondary" align="center">
            {copy.s149.identity(maskedPhone, landlordContext?.estateName ?? "")}
          </AppText>
        </View>

        {keepsRunning.length > 0 ? (
          <View
            style={[
              styles.card,
              {
                borderRadius: theme.radii.card,
                backgroundColor: theme.colors.background,
                padding: theme.spacing.cardPadding,
              },
            ]}
          >
            <AppText variant="eyebrow" tone="secondary">
              {copy.s149.keepsRunning}
            </AppText>
            {keepsRunning.map((line) => (
              <View key={line.key} style={styles.line}>
                <Icon
                  name={line.key === "settlement" ? "bank" : "bell"}
                  size={theme.sizes.iconSmall}
                  color={theme.colors.accent}
                />
                <View style={styles.lineText}>
                  <AppText variant="bodySmall" weight="semiBold">
                    {line.title}
                  </AppText>
                  {line.detail ? (
                    <AppText variant="meta" tone="secondary">
                      {line.detail}
                    </AppText>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        ) : null}

        <Banner tone="check" icon="warning" message={copy.s149.alertsStop} />

        <View style={styles.actions}>
          <View style={styles.action}>
            <Button
              label={copy.s149.staySignedIn}
              variant="secondary"
              disabled={isSigningOut}
              onPress={() => {
                analytics.track("lnd_sign_out_cancelled");
                navigation.goBack();
              }}
            />
          </View>
          <View style={styles.action}>
            <Button
              label={copy.s149.signOut}
              variant="destructive"
              isLoading={isSigningOut}
              leadingIcon={
                <Icon
                  name="signOut"
                  size={theme.sizes.iconSmall}
                  color={theme.colors.surface}
                />
              }
              onPress={confirmSignOut}
            />
          </View>
        </View>
        <AppText variant="meta" tone="secondary" align="center">
          {copy.s149.footnote}
        </AppText>
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 8 },
  identity: { alignItems: "center", gap: 8, paddingTop: 8 },
  badge: {
    width: SIGN_OUT_BADGE_EDGE_LENGTH,
    height: SIGN_OUT_BADGE_EDGE_LENGTH,
    borderRadius: SIGN_OUT_BADGE_EDGE_LENGTH / 2,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  card: { gap: 12 },
  line: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  lineText: { flex: 1, gap: 2 },
  actions: { flexDirection: "row", gap: 12 },
  action: { flex: 1 },
});
