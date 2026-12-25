// 02 · Sign in (SignIn.dc.html)
import {
  useDevicePreferencesStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  BrandMark,
  Screen,
  SegmentedControl,
  TextLink,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { environment } from "../../../app/env";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { openInstalledApp } from "../../../lib/externalLinks";
import { SignInForm } from "../components/SignInForm";

type AccountType = "resident" | "landlord";

const ACCOUNT_TYPE_OPTIONS = [
  { value: "resident", label: copy.signIn.resident },
  { value: "landlord", label: copy.signIn.landlord },
] as const;

export function SignIn() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"SignIn">();
  const rememberedPhone = useDevicePreferencesStore(
    (preferences) => preferences.rememberedPhone,
  );
  const lastHomeLabel = useDevicePreferencesStore(
    (preferences) => preferences.lastHomeLabel,
  );
  const signedOutNotice = useSessionStore((session) => session.signedOutNotice);
  const [isLandlordAppMissing, setIsLandlordAppMissing] = useState(false);

  async function handleAccountTypeChange(accountType: AccountType) {
    if (accountType === "resident") {
      return;
    }
    // Landlords sign in with the landlord app (ADR-01); the switch hands over.
    const wasOpened = await openInstalledApp(environment.landlordAppUrl);
    setIsLandlordAppMissing(!wasOpened);
  }

  const noticeMessage =
    route.params?.notice === "tooManyCodes"
      ? copy.signIn.tooManyCodes
      : signedOutNotice === "sessionExpired"
        ? copy.signIn.sessionExpired
        : undefined;

  return (
    <Screen margin="flow">
      <View style={styles.content}>
        <BrandMark wordmark={copy.common.wordmark} />
        <SegmentedControl<AccountType>
          accessibilityLabel={copy.signIn.accountTypeLabel}
          options={ACCOUNT_TYPE_OPTIONS}
          value="resident"
          onChangeValue={(accountType) =>
            void handleAccountTypeChange(accountType)
          }
        />
        <View style={styles.heading}>
          <AppText variant="flowHeading">{copy.signIn.heading}</AppText>
          <AppText tone="secondary">
            {lastHomeLabel
              ? copy.signIn.subHeadingForHome(lastHomeLabel)
              : copy.signIn.subHeadingGeneric}
          </AppText>
        </View>
        <SignInForm
          mode="signIn"
          rememberedPhone={rememberedPhone}
          notice={
            <>
              {noticeMessage ? (
                <Banner tone="check" message={noticeMessage} />
              ) : null}
              {isLandlordAppMissing ? (
                <Banner
                  tone="neutral"
                  message={copy.signIn.landlordAppMissing}
                />
              ) : null}
            </>
          }
          // The session change swaps the navigator; nothing to do here.
          onSignedIn={() => undefined}
          onNewDevice={(challenge) =>
            navigation.navigate("NewDeviceOtp", {
              challengeId: challenge.challengeId,
              destinationMasked: challenge.destinationMasked,
              resendAt: challenge.resendAt,
            })
          }
          onForgotPasswordPress={(phone) =>
            navigation.navigate("ResetPassword", { phone })
          }
        />
      </View>
      <TextLink
        leadingText={copy.signIn.newHere}
        label={copy.signIn.joinWithInvite}
        onPress={() => navigation.navigate("JoinInvite")}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, gap: 24, paddingTop: 8 },
  heading: { gap: 6 },
});
