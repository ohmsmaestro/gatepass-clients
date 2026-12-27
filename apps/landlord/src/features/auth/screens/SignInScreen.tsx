// 100 · Landlord sign in (LandlordSignIn.dc.html)
import {
  useDevicePreferencesStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  BrandMark,
  Button,
  Screen,
  SegmentedControl,
  TextLink,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { useClosureNoticeStore } from "../../../shared/bootstrap/closureNotice";
import { usePendingInviteStore } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import { SignInForm } from "../components/SignInForm";
import { useResidentApp } from "../hooks/useResidentApp";
import { useChosenRoleStore } from "../../../shared/bootstrap/chosenRole";

type AccountType = "resident" | "landlord";

const ACCOUNT_TYPE_OPTIONS = [
  { value: "resident", label: copy.s100.resident },
  { value: "landlord", label: copy.s100.landlord },
] as const;

export function SignInScreen() {
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"SignIn">();
  const rememberedPhone = useDevicePreferencesStore(
    (preferences) => preferences.rememberedPhone,
  );
  const signedOutNotice = useSessionStore((session) => session.signedOutNotice);
  const closureNoticeMessage = useClosureNoticeStore(
    (closureNotice) => closureNotice.message,
  );
  // The screen goes when someone signs in: the notice goes with it.
  useEffect(() => () => useClosureNoticeStore.getState().clear(), []);
  const pendingInviteIntent = usePendingInviteStore(
    (pendingInvite) => pendingInvite.intent,
  );
  const residentApp = useResidentApp();
  // The role chosen on this phone last time (LND-125).
  const chosenRole = useChosenRoleStore((chosen) => chosen.role);
  useEffect(() => {
    void useChosenRoleStore.getState().hydrate();
  }, []);
  const [hasNoLandlordAccess, setHasNoLandlordAccess] = useState(false);

  // An invite link started the app: show the invite once sign-in is up.
  useEffect(() => {
    const pendingInvite = usePendingInviteStore.getState();
    if (pendingInvite.inviteCode !== null && pendingInvite.intent === "open") {
      const inviteCode = pendingInvite.inviteCode;
      pendingInvite.clear();
      navigation.navigate("RegistrationStack", {
        screen: "InviteLanding",
        params: { code: inviteCode },
      });
    }
  }, [navigation]);

  function handleAccountTypeChange(accountType: AccountType) {
    if (accountType === "resident") {
      // Residents sign in with the tenant app (ADR-01); the switch hands over.
      void residentApp.open();
    }
  }

  const noticeMessage =
    route.params?.notice === "tooManyCodes"
      ? copy.s100.tooManyCodes
      : signedOutNotice === "sessionExpired"
        ? copy.s100.sessionExpired
        : undefined;

  return (
    <Screen margin="flow">
      <View style={styles.content}>
        <BrandMark wordmark={copy.common.wordmark} />
        <View style={styles.accountType}>
          <AppText variant="label" weight="semiBold" tone="label">
            {copy.s100.accountTypeLabel}
          </AppText>
          <SegmentedControl<AccountType>
            accessibilityLabel={copy.s100.accountTypeLabel}
            options={ACCOUNT_TYPE_OPTIONS}
            value="landlord"
            onChangeValue={handleAccountTypeChange}
          />
        </View>
        <View style={styles.heading}>
          <AppText variant="flowHeading">{copy.s100.heading}</AppText>
          <AppText tone="secondary">{copy.s100.subHeading}</AppText>
        </View>
        <SignInForm
          mode="signIn"
          rememberedPhone={rememberedPhone}
          notice={
            <>
              {closureNoticeMessage ? (
                <Banner tone="check" message={closureNoticeMessage} />
              ) : null}
              {noticeMessage ? (
                <Banner tone="check" message={noticeMessage} />
              ) : null}
              {pendingInviteIntent === "acceptAfterSignIn" ? (
                <Banner tone="allow" message={copy.s100.signInToAcceptInvite} />
              ) : null}
              {residentApp.isMissing ? (
                <Banner tone="neutral" message={copy.s100.residentAppMissing} />
              ) : chosenRole === "resident" ? (
                <View style={styles.noAccess}>
                  <Banner
                    tone="neutral"
                    icon="home"
                    message={copy.s100.lastUsedAsResident}
                  />
                  <Button
                    label={copy.s100.openResidentApp}
                    variant="secondary"
                    dimension="medium"
                    onPress={() => void residentApp.open()}
                  />
                </View>
              ) : null}
              {hasNoLandlordAccess ? (
                <View style={styles.noAccess}>
                  <Banner
                    tone="check"
                    announce="alert"
                    message={copy.noAccess.heading}
                  />
                  <View style={styles.noAccessActions}>
                    <View style={styles.noAccessAction}>
                      <Button
                        label={copy.noAccess.acceptInvite}
                        variant="secondary"
                        dimension="medium"
                        onPress={() => navigation.navigate("InviteCodeEntry")}
                      />
                    </View>
                    <View style={styles.noAccessAction}>
                      <Button
                        label={copy.noAccess.resident}
                        variant="secondary"
                        dimension="medium"
                        onPress={() => void residentApp.open()}
                      />
                    </View>
                  </View>
                </View>
              ) : null}
            </>
          }
          // The session change swaps the navigator; nothing to do here.
          onSignedIn={() => undefined}
          onNewDevice={(challenge) => {
            setHasNoLandlordAccess(false);
            navigation.navigate("NewDeviceCode", {
              challengeId: challenge.challengeId,
              destinationMasked: challenge.destinationMasked,
              resendAt: challenge.resendAt,
            });
          }}
          onForgotPasswordPress={(phone) =>
            navigation.navigate("ResetPassword", { phone })
          }
          onNoLandlordAccess={() => setHasNoLandlordAccess(true)}
        />
      </View>
      <TextLink
        leadingText={copy.s100.invitedByEstate}
        label={copy.s100.acceptInvite}
        onPress={() => navigation.navigate("InviteCodeEntry")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: 24, paddingTop: 8 },
  accountType: { gap: 8 },
  heading: { gap: 6 },
  noAccess: { gap: 10 },
  noAccessActions: { flexDirection: "row", gap: 10 },
  noAccessAction: { flex: 1 },
});
