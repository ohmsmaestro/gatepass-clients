// 03 · Confirm it's you (NewDevice.dc.html)
import { isAuthSessionResult, useOtpChallenge } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  HeaderBar,
  Screen,
} from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { analytics } from "../../../lib/analytics";
import { CodeEntry } from "../components/CodeEntry";
import { useSessionEntry } from "../hooks/useSessionEntry";

export function NewDevice() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"NewDeviceOtp">();
  const enterSession = useSessionEntry();
  // Optional chaining: in design preview the route can be opened bare.
  const challengeId = route.params?.challengeId;
  const resendAt = route.params?.resendAt;

  const otp = useOtpChallenge({
    challenge: challengeId && resendAt ? { challengeId, resendAt } : null,
    trustDevice: true,
    async onVerified(verifyResult) {
      if (isAuthSessionResult(verifyResult)) {
        // Starts the session; the root navigator leaves for Home, or for
        // Create PIN when the account has none.
        await enterSession(verifyResult);
        analytics.track("sign_in_succeeded", { new_device: true });
      }
    },
  });

  const hasTooManyAttempts = otp.error?.code === "OTP_ATTEMPTS_EXCEEDED";
  useEffect(() => {
    if (hasTooManyAttempts) {
      navigation.navigate("SignIn", { notice: "tooManyCodes" });
    }
  }, [hasTooManyAttempts, navigation]);

  return (
    <Screen
      margin="flow"
      footer={
        <Button
          label={copy.newDevice.submit}
          disabled={!otp.isCodeComplete}
          isLoading={otp.isVerifying}
          onPress={() => otp.verify(otp.code)}
        />
      }
    >
      <HeaderBar
        title={copy.newDevice.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <Banner tone="check" icon="phone">
          {copy.newDevice.noticeBeforePhone}
          <AppText variant="bodySmall" weight="bold" tone="check">
            {route.params?.destinationMasked ?? ""}
          </AppText>
          {copy.newDevice.noticeAfterPhone}
        </Banner>
        <CodeEntry otp={otp} whatsAppLabel={copy.newDevice.sendByWhatsApp} />
        <AppText variant="bodySmall" tone="secondary">
          {copy.newDevice.helper}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20 },
});
