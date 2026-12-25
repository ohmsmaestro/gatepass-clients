// 05 · Reset password (ForgotPassword.dc.html)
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
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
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
 * returns to Sign in, not to the previous step.
 */
export function ForgotPassword() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"ResetPassword">();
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

  const stepLabel = copy.resetPassword.stepLabel(STEP_NUMBERS[step]);

  return (
    <Screen margin="flow">
      <View style={styles.topRow}>
        <IconButton
          icon="chevronLeft"
          accessibilityLabel={copy.resetPassword.backToSignIn}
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
          onTooManyAttempts={() => restartWith(copy.resetPassword.tooManyCodes)}
        />
      ) : null}
      {step === "password" ? (
        <PasswordStep
          phone={phone ?? ""}
          resetToken={resetToken}
          onTokenRejected={() => restartWith(copy.resetPassword.startAgain)}
          onSaved={() => navigation.replace("ResetPasswordDone")}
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
  });

  return (
    <View style={styles.step}>
      <View style={styles.heading}>
        <AppText variant="flowHeading">
          {copy.resetPassword.phoneHeading}
        </AppText>
        <AppText tone="secondary">{copy.resetPassword.phoneSubHeading}</AppText>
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
      <Button
        label={copy.resetPassword.sendCode}
        disabled={!formState.isValid}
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
        <AppText variant="flowHeading">
          {copy.resetPassword.codeHeading}
        </AppText>
        <AppText tone="secondary">
          {copy.resetPassword.codeSubHeading(phone ? maskPhone(phone) : "")}
        </AppText>
      </View>
      <CodeEntry otp={otp} resendLeadingText={copy.resetPassword.didNotGetIt} />
      <View style={styles.spacer} />
      <Button
        label={copy.resetPassword.continueLabel}
        disabled={!otp.isCodeComplete}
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
  onSaved: () => void;
}

function PasswordStep({
  phone,
  resetToken,
  onTokenRejected,
  onSaved,
}: PasswordStepProps) {
  const savePassword = useSaveNewPassword();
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
  });

  return (
    <View style={styles.step}>
      <View style={styles.heading}>
        <AppText variant="flowHeading">
          {copy.resetPassword.passwordHeading}
        </AppText>
        <AppText tone="secondary">
          {copy.resetPassword.passwordSubHeading}
        </AppText>
      </View>
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <PasswordField
            label={copy.resetPassword.newPasswordLabel}
            purpose="new"
            showPasswordLabel={copy.common.showPassword}
            hidePasswordLabel={copy.common.hidePassword}
            value={field.value}
            onChangeText={(enteredPassword) => {
              field.onChange(enteredPassword);
              setSaveError(null);
            }}
            onBlur={field.onBlur}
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
            label={copy.resetPassword.confirmPasswordLabel}
            purpose="new"
            showPasswordLabel={copy.common.showPassword}
            hidePasswordLabel={copy.common.hidePassword}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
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
      <Button
        label={copy.resetPassword.savePassword}
        disabled={!formState.isValid}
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
