// 105 · Confirm your number (LandlordVerifyPhone.dc.html)
import { isSignupTokenResult, useOtpChallenge } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  HeaderBar,
  Screen,
} from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { useLandlordNavigation } from "../../../navigation/types";
import { useRegistrationDraftStore } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { CodeEntry } from "../../auth";
import { RegistrationProgress } from "../components/RegistrationProgress";
import { analytics } from "../../../shared/analytics/analytics";

/**
 * Step 2 of 4. The code went to the invite's number; the app only knows it
 * masked, as the platform returned it (D-47). The number cannot be changed
 * here: a wrong number is fixed by the estate on the invite.
 */
export function SignupVerifyPhoneScreen() {
  const navigation = useLandlordNavigation();
  const invite = useRegistrationDraftStore((draft) => draft.invite);
  const challenge = useRegistrationDraftStore((draft) => draft.challenge);
  const isCaretakerInvite = invite?.type === "CARETAKER";
  const isOffline = useWritesDisabledOffline();

  const otp = useOtpChallenge({
    challenge,
    onVerified(verifyResult) {
      if (isSignupTokenResult(verifyResult)) {
        // The code of an invite goes out by text message.
        analytics.track("lnd_signup_phone_verified", { channel: "SMS" });
        useRegistrationDraftStore
          .getState()
          .setSignupToken(verifyResult.signupToken);
        // The verified code cannot be used twice, so this step is not kept
        // under the password step.
        navigation.replace("SignupPassword");
      }
    },
  });

  const hasTooManyAttempts = otp.error?.code === "OTP_ATTEMPTS_EXCEEDED";
  const maskedPhone = challenge?.destinationMasked ?? invite?.phoneMasked ?? "";
  const inviterName = invite?.inviterName ?? invite?.estateName ?? "";

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s105.verify}
            disabled={!otp.isCodeComplete || hasTooManyAttempts || isOffline}
            isLoading={otp.isVerifying}
            onPress={() => otp.verify(otp.code)}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s105.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <RegistrationProgress
          step={2}
          totalSteps={isCaretakerInvite ? 3 : 4}
          label={
            isCaretakerInvite
              ? copy.s105.caretakerStepLabel
              : copy.s105.stepLabel
          }
        />
        <AppText tone="secondary">
          {copy.s105.bodyBeforePhone}
          <AppText weight="bold">{maskedPhone}</AppText>
          {copy.s105.bodyAfterPhone}
        </AppText>
        <CodeEntry otp={otp} whatsAppLabel={copy.s105.sendByWhatsApp} />
        {otp.lastChannel === "WHATSAPP" && !otp.isResending ? (
          <Banner
            tone="allow"
            variant="row"
            icon="check"
            message={copy.s105.sentOnWhatsApp}
          />
        ) : null}
        {hasTooManyAttempts ? (
          <Banner
            tone="deny"
            announce="alert"
            message={copy.s105.tooManyCodes}
          />
        ) : null}
        <AppText variant="bodySmall" tone="secondary">
          {copy.s105.wrongNumber(inviterName)}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingTop: 8 },
  footer: { gap: 8 },
});
