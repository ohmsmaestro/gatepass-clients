// Not designed · Confirm it’s you: the new-device code step, built on the
// layout of 105 · Confirm your number (LandlordVerifyPhone.dc.html) without
// the step bar (TICKETS LND-122).
import { isAuthSessionResult, useOtpChallenge } from "@gatepass/mobile-shell";
import { AppText, Button, HeaderBar, Screen } from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { CodeEntry } from "../components/CodeEntry";
import { useSessionEntry } from "../hooks/useSessionEntry";
import { analytics } from "../../../shared/analytics/analytics";

export function NewDeviceCodeScreen() {
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"NewDeviceCode">();
  const enterSession = useSessionEntry();
  const isOffline = useWritesDisabledOffline();
  // Optional chaining: in design preview the route can be opened bare.
  const challengeId = route.params?.challengeId;
  const resendAt = route.params?.resendAt;

  const otp = useOtpChallenge({
    challenge: challengeId && resendAt ? { challengeId, resendAt } : null,
    trustDevice: true,
    async onVerified(verifyResult) {
      if (isAuthSessionResult(verifyResult)) {
        // Starts the session; the root navigator leaves for the dashboard,
        // or for the set-up step the account still owes.
        await enterSession(verifyResult);
        analytics.track("lnd_new_device_code_verified");
        analytics.track("lnd_sign_in_succeeded");
      }
    },
  });

  const hasTooManyAttempts = otp.error?.code === "OTP_ATTEMPTS_EXCEEDED";
  useEffect(() => {
    if (hasTooManyAttempts) {
      navigation.popTo("SignIn", { notice: "tooManyCodes" });
    }
  }, [hasTooManyAttempts, navigation]);

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.newDevice.verify}
            disabled={!otp.isCodeComplete || isOffline}
            isLoading={otp.isVerifying}
            onPress={() => otp.verify(otp.code)}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.newDevice.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <AppText tone="secondary">
          {copy.newDevice.bodyBeforePhone}
          <AppText weight="bold">
            {route.params?.destinationMasked ?? ""}
          </AppText>
          {copy.newDevice.bodyAfterPhone}
        </AppText>
        <CodeEntry otp={otp} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingTop: 16 },
  footer: { gap: 8 },
});
