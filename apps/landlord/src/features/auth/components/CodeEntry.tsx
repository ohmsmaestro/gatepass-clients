import type { AppError } from "@gatepass/api-client";
import type { OtpChannel } from "@gatepass/mobile-shell";
import { OtpInput, ResendRow } from "@gatepass/mobile-ui";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../shared/copy/en";
import { otpErrorMessage } from "../model/otpMessages";

interface CodeEntryProps {
  /** The object returned by `useOtpChallenge`. */
  otp: {
    code: string;
    setCode: (code: string) => void;
    verify: (code: string) => void;
    isVerifying: boolean;
    resend: (channel: OtpChannel) => void;
    isResending: boolean;
    secondsLeft: number;
    error: AppError | null;
  };
  /** Words before the countdown: "Didn’t get it?" (101 only). */
  resendLeadingText?: string;
  /** WhatsApp link at the right: "Send by WhatsApp" (105). */
  whatsAppLabel?: string;
}

/**
 * The six boxes and the resend row shared by the new-device code step, step 2
 * of 101 · Reset password and 105 · Confirm your number. Submits by
 * itself on the sixth digit; the screen keeps its button.
 */
export function CodeEntry({
  otp,
  resendLeadingText,
  whatsAppLabel,
}: CodeEntryProps) {
  const hasExpired = otp.error?.code === "OTP_EXPIRED";
  return (
    <View style={styles.wrapper}>
      <OtpInput
        value={otp.code}
        onChangeValue={otp.setCode}
        onComplete={otp.verify}
        error={otpErrorMessage(otp.error)}
        isDisabled={otp.isVerifying}
        autoFocus
      />
      <ResendRow
        // An expired code can be replaced straight away.
        secondsLeft={hasExpired ? 0 : otp.secondsLeft}
        waitingLabel={copy.otp.resendIn}
        resendLabel={hasExpired ? copy.otp.sendNewCode : copy.otp.resendCode}
        onResendPress={() => otp.resend("SMS")}
        leadingText={resendLeadingText}
        alternateLabel={whatsAppLabel}
        onAlternatePress={
          whatsAppLabel ? () => otp.resend("WHATSAPP") : undefined
        }
        isBusy={otp.isResending || otp.isVerifying}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 8 },
});
