// 101 · Reset password (LandlordForgot.dc.html)
import type { AppError } from "@gatepass/api-client";
import { formatNationalPhoneInput, maskPhone } from "@gatepass/core";
import {
  type OtpChallenge,
  isResetTokenResult,
  useOtpChallenge,
} from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  IconButton,
  PasswordField,
  PhoneField,
  RuleChecklist,
  Screen,
  StepLabel,
  StepProgressBar,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import {
  useLandlordNavigation,
  useLandlordRoute,
} from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { CodeEntry } from "../components/CodeEntry";
import {
  useRequestPasswordReset,
  useSaveNewPassword,
} from "../hooks/usePasswordReset";
import {
  type NewPasswordFormValues,
  newPasswordFormSchema,
  passwordRefusalMessage,
  resetPasswordChecklist,
} from "../model/passwordRules";
import {
  type PhoneFormInput,
  type PhoneFormValues,
  phoneFormSchema,
} from "../model/signInForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

type ResetStep = "phone" | "code" | "password";

const STEP_NUMBERS: Record<ResetStep, number> = {
  phone: 1,
  code: 2,
  password: 3,
};
const TOTAL_STEPS = 3;
const NATIONAL_PREFIX_LENGTH = "+234".length;
const RULE_STATE_LABELS = {
  met: copy.common.ruleMet,
  pending: copy.common.rulePending,
  failed: copy.common.ruleFailed,
};

/**
 * Three steps in one route: phone, code, new password. Back from any step
 * returns to Sign in, not to the previous step. The reset signs the user
 * out of other phones and starts a 24-hour payout hold (told on 102).
 */
export function ResetPasswordScreen() {
  const navigation = useLandlordNavigation();
  const route = useLandlordRoute<"ResetPassword">();
  const [step, setStep] = useState<ResetStep>("phone");
  const [phone, setPhone] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<OtpChallenge | null>(null);
  // Held in memory only, for the one call that spends it.
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [restartNotice, setRestartNotice] = useState<string | null>(null);

  function restartWith(notice: string) {
    setChallenge(null);
    setResetToken(null);
    setRestartNotice(notice);
    setStep("phone");
  }

  const stepLabel = copy.s101.stepLabel(STEP_NUMBERS[step]);

  return (
    <Screen margin="flow">
      <View style={styles.topRow}>
        <IconButton
          icon="chevronLeft"
          accessibilityLabel={copy.s101.backToSignIn}
          onPress={navigation.goBack}
        />
        <StepLabel label={stepLabel} />
      </View>
      <StepProgressBar
        currentStep={STEP_NUMBERS[step]}
        totalSteps={TOTAL_STEPS}
        label={stepLabel}
      />
      {step === "phone" ? (
        <PhoneStep
          initialPhone={phone ?? route.params?.phone ?? null}
          notice={restartNotice}
          onCodeSent={(enteredPhone, sentChallenge) => {
            setPhone(enteredPhone);
            setChallenge(sentChallenge);
            setRestartNotice(null);
            setStep("code");
          }}
        />
      ) : null}
      {step === "code" ? (
        <CodeStep
          phone={phone}
          challenge={challenge}
          onVerified={(verifiedResetToken) => {
            setResetToken(verifiedResetToken);
            setStep("password");
          }}
          onTooManyAttempts={() => restartWith(copy.s101.tooManyCodes)}
        />
      ) : null}
      {step === "password" ? (
        <PasswordStep
          phone={phone ?? ""}
          resetToken={resetToken}
          onTokenRejected={() => restartWith(copy.s101.startAgain)}
          onSaved={(resetResult) =>
            navigation.replace("ResetPasswordDone", {
              // Adopt when contract field lands (LND-124): the platform's
              // times where the answer has them; otherwise the device time
              // of the answer, and 102 counts the hold from it.
              changedAt: resetResult.changedAt ?? new Date().toISOString(),
              payoutsResumeAt: resetResult.payoutHoldUntil ?? undefined,
            })
          }
        />
      ) : null}
    </Screen>
  );
}

interface PhoneStepProps {
  initialPhone: string | null;
  notice: string | null;
  onCodeSent: (phone: string, challenge: OtpChallenge) => void;
}

function PhoneStep({ initialPhone, notice, onCodeSent }: PhoneStepProps) {
  const requestReset = useRequestPasswordReset();
  const isOffline = useWritesDisabledOffline();
  const [requestError, setRequestError] = useState<AppError | null>(null);
  const { control, handleSubmit, formState } = useForm<
    PhoneFormInput,
    unknown,
    PhoneFormValues
  >({
    resolver: zodResolver(phoneFormSchema),
    mode: "onChange",
    defaultValues: {
      phone: initialPhone
        ? formatNationalPhoneInput(initialPhone.slice(NATIONAL_PREFIX_LENGTH))
        : "",
    },
  });

  const submit = handleSubmit((formValues) => {
    setRequestError(null);
    requestReset.mutate(formValues.phone, {
      onSuccess: (sentChallenge) => onCodeSent(formValues.phone, sentChallenge),
      onError: (thrownValue) => setRequestError(toAppError(thrownValue)),
    });
  }, announceFirstInvalidField);

  return (
    <View style={styles.step}>
      <View style={styles.heading}>
        <AppText variant="flowHeading">{copy.s101.phoneHeading}</AppText>
        <AppText tone="secondary">{copy.s101.phoneSubHeading}</AppText>
      </View>
      {notice ? <Banner tone="check" message={notice} /> : null}
      <Controller
        control={control}
        name="phone"
        render={({ field, fieldState }) => (
          <PhoneField
            label={copy.common.phoneNumberLabel}
            value={field.value}
            onChangeValue={field.onChange}
            onBlur={field.onBlur}
            ref={field.ref}
            editable={!requestReset.isPending}
            error={
              fieldState.error && fieldState.isTouched
                ? copy.common.phoneInvalid
                : undefined
            }
          />
        )}
      />
      {requestError ? (
        <Banner
          tone="deny"
          variant="row"
          announce="alert"
          message={generalErrorMessage(requestError)}
        />
      ) : null}
      <View style={styles.spacer} />
      <OfflineWriteNotice />
      <Button
        label={copy.s101.sendCode}
        disabled={!formState.isValid || isOffline}
        isLoading={requestReset.isPending}
        onPress={() => void submit()}
      />
    </View>
  );
}

interface CodeStepProps {
  phone: string | null;
  challenge: OtpChallenge | null;
  onVerified: (resetToken: string) => void;
  onTooManyAttempts: () => void;
}

function CodeStep({
  phone,
  challenge,
  onVerified,
  onTooManyAttempts,
}: CodeStepProps) {
  const isOffline = useWritesDisabledOffline();
  const otp = useOtpChallenge({
    challenge,
    onVerified(verifyResult) {
      if (isResetTokenResult(verifyResult)) {
        onVerified(verifyResult.resetToken);
      }
    },
  });

  const hasTooManyAttempts = otp.error?.code === "OTP_ATTEMPTS_EXCEEDED";
  useEffect(() => {
    if (hasTooManyAttempts) {
      onTooManyAttempts();
    }
  }, [hasTooManyAttempts, onTooManyAttempts]);

  return (
    <View style={styles.step}>
      <View style={styles.heading}>
        <AppText variant="flowHeading">{copy.s101.codeHeading}</AppText>
        <AppText tone="secondary">
          {copy.s101.codeSubHeading(phone ? maskPhone(phone) : "")}
        </AppText>
      </View>
      <CodeEntry otp={otp} resendLeadingText={copy.s101.didNotGetIt} />
      <View style={styles.spacer} />
      <OfflineWriteNotice />
      <Button
        label={copy.s101.continueLabel}
        disabled={!otp.isCodeComplete || isOffline}
        isLoading={otp.isVerifying}
        onPress={() => otp.verify(otp.code)}
      />
    </View>
  );
}

interface PasswordStepProps {
  phone: string;
  resetToken: string | null;
  onTokenRejected: () => void;
  onSaved: (resetResult: {
    changedAt: string | null;
    payoutHoldUntil: string | null;
  }) => void;
}

function PasswordStep({
  phone,
  resetToken,
  onTokenRejected,
  onSaved,
}: PasswordStepProps) {
  const savePassword = useSaveNewPassword();
  const isOffline = useWritesDisabledOffline();
  const [saveError, setSaveError] = useState<AppError | null>(null);
  const formSchema = useMemo(() => newPasswordFormSchema(phone), [phone]);
  const { control, handleSubmit, formState } = useForm<NewPasswordFormValues>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: { password: "", confirmPassword: "" },
  });
  const password = useWatch({ control, name: "password" });
  const confirmPassword = useWatch({ control, name: "confirmPassword" });

  const checklist = resetPasswordChecklist({
    password,
    confirmPassword,
    phone,
    serverError: saveError,
  });
  const isRejectedByPolicy =
    saveError?.code === "PASSWORD_POLICY" ||
    saveError?.code === "PASSWORD_REUSED";

  const submit = handleSubmit((formValues) => {
    if (resetToken === null) {
      onTokenRejected();
      return;
    }
    setSaveError(null);
    savePassword.mutate(
      { resetToken, newPassword: formValues.password },
      {
        onSuccess: onSaved,
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "RESET_TOKEN_INVALID") {
            onTokenRejected();
            return;
          }
          setSaveError(error);
        },
      },
    );
  }, announceFirstInvalidField);

  return (
    <View style={styles.step}>
      <View style={styles.heading}>
        <AppText variant="flowHeading">{copy.s101.passwordHeading}</AppText>
        <AppText tone="secondary">{copy.s101.passwordSubHeading}</AppText>
      </View>
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <PasswordField
            label={copy.s101.newPasswordLabel}
            purpose="new"
            showPasswordLabel={copy.common.showPassword}
            hidePasswordLabel={copy.common.hidePassword}
            value={field.value}
            onChangeText={(enteredPassword) => {
              field.onChange(enteredPassword);
              setSaveError(null);
            }}
            onBlur={field.onBlur}
            ref={field.ref}
            editable={!savePassword.isPending}
            // The platform's own words for a policy refusal.
            error={
              isRejectedByPolicy && saveError
                ? passwordRefusalMessage(saveError)
                : undefined
            }
          />
        )}
      />
      <Controller
        control={control}
        name="confirmPassword"
        render={({ field }) => (
          <PasswordField
            label={copy.s101.confirmPasswordLabel}
            purpose="new"
            showPasswordLabel={copy.common.showPassword}
            hidePasswordLabel={copy.common.hidePassword}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            ref={field.ref}
            editable={!savePassword.isPending}
          />
        )}
      />
      <RuleChecklist items={checklist} stateLabels={RULE_STATE_LABELS} />
      {saveError && !isRejectedByPolicy ? (
        <Banner
          tone="deny"
          variant="row"
          announce="alert"
          message={generalErrorMessage(saveError)}
        />
      ) : null}
      <View style={styles.spacer} />
      <OfflineWriteNotice />
      <Button
        label={copy.s101.savePassword}
        disabled={!formState.isValid || isOffline}
        isLoading={savePassword.isPending}
        onPress={() => void submit()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  step: { flex: 1, gap: 20, paddingTop: 24 },
  heading: { gap: 6 },
  spacer: { flex: 1 },
});
