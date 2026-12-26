// 10 · Welcome and sign in (Onboarding.dc.html), step 2: code
import { formatPhone } from "@gatepass/core";
import { isSignupTokenResult, useOtpChallenge } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  HeaderBar,
  Screen,
} from "@gatepass/mobile-ui";
import { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { analytics } from "../../../lib/analytics";
import { useSignupFlowStore } from "../../../state/signupFlow";
import { CodeEntry } from "../../auth/shared";

export function SignupOtp() {
  const navigation = useTenantNavigation();
  const phone = useSignupFlowStore((signupFlow) => signupFlow.phone);
  const challenge = useSignupFlowStore((signupFlow) => signupFlow.challenge);

  const otp = useOtpChallenge({
    challenge,
    onVerified(verifyResult) {
      if (isSignupTokenResult(verifyResult)) {
        // The token stays in memory; it is never put in route parameters.
        useSignupFlowStore.getState().setSignupToken(verifyResult.signupToken);
        analytics.track("signup_step_completed", { step: "otp" });
        navigation.replace("CreatePassword");
      }
    },
  });

  const hasTooManyAttempts = otp.error?.code === "OTP_ATTEMPTS_EXCEEDED";
  useEffect(() => {
    if (hasTooManyAttempts) {
      const timer = setTimeout(() => navigation.goBack(), 2500);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [hasTooManyAttempts, navigation]);

  const formattedPhone = phone ? formatPhone(phone) : "";

  return (
    <Screen
      margin="flow"
      footer={
        <Button
          label={copy.signupOtp.verify}
          disabled={!otp.isCodeComplete || hasTooManyAttempts}
          isLoading={otp.isVerifying}
          onPress={() => otp.verify(otp.code)}
        />
      }
    >
      <HeaderBar
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <View style={styles.heading}>
          <AppText variant="flowHeading">{copy.signupOtp.heading}</AppText>
          <AppText tone="secondary">
            {otp.lastChannel === "WHATSAPP"
              ? copy.signupOtp.sentByWhatsApp(formattedPhone)
              : copy.signupOtp.sentBySms(formattedPhone)}
          </AppText>
        </View>
        {hasTooManyAttempts ? (
          <Banner
            tone="deny"
            announce="alert"
            message={copy.signupOtp.tooManyCodes}
          />
        ) : null}
        <CodeEntry otp={otp} whatsAppLabel={copy.signupOtp.useWhatsApp} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 24, paddingTop: 8 },
  heading: { gap: 6 },
});
