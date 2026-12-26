// 144 · Change password (LandlordChangePassword.dc.html)
import type { AppError } from "@gatepass/api-client";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  Banner,
  Button,
  ConfirmSheet,
  HeaderBar,
  RuleChecklist,
  Screen,
  TextLink,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordNavigation } from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { useUnsavedChangesPrompt } from "../../../shared/states/useUnsavedChangesPrompt";
import { useRequireStepUp } from "../../../shared/stepUp/StepUpProvider";
import { passwordRefusalMessage, useSignOut } from "../../auth";
import { RequiredPasswordField } from "../components/RequiredPasswordField";
import { usePasswordChange } from "../hooks/usePasswordChange";
import {
  type ChangePasswordFormValues,
  changePasswordChecklist,
  changePasswordFormSchema,
  isNewPasswordRefusal,
} from "../model/changePasswordForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

const RULE_STATE_LABELS = {
  met: copy.common.ruleMet,
  pending: copy.common.rulePending,
  failed: copy.common.ruleFailed,
};

/**
 * Current password, new password twice and the live tick list. "Update
 * password" asks for the app PIN, changes the password, signs the other
 * phones out and replaces this screen with 145. "Forgot it?" signs out, so
 * the reset (101) can be started from Sign in. Back → 142.
 */
export function ChangePasswordScreen() {
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openSettings);
  const requireStepUp = useRequireStepUp();
  const changePassword = usePasswordChange();
  const signOut = useSignOut();
  const isOffline = useWritesDisabledOffline();
  const phone = useSessionStore((session) => session.user?.phone ?? "");
  const [changeError, setChangeError] = useState<AppError | null>(null);
  const [isConfirmingPin, setIsConfirmingPin] = useState(false);
  const [isResetSheetOpen, setIsResetSheetOpen] = useState(false);

  const formSchema = useMemo(() => changePasswordFormSchema(phone), [phone]);
  const { control, handleSubmit, formState } =
    useForm<ChangePasswordFormValues>({
      resolver: zodResolver(formSchema),
      mode: "onChange",
      defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
    });
  const password = useWatch({ control, name: "password" });
  const confirmPassword = useWatch({ control, name: "confirmPassword" });
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    formState.isDirty,
  );

  const checklist = changePasswordChecklist({
    password,
    confirmPassword,
    phone,
    serverError: changeError,
  });
  const isCurrentPasswordWrong =
    changeError?.code === "AUTH_INVALID_CREDENTIALS";
  const isNewPasswordRefused = isNewPasswordRefusal(changeError);
  const isSaving = changePassword.isPending || isConfirmingPin;

  function confirmWithPin(): Promise<string | null> {
    setIsConfirmingPin(true);
    return requireStepUp("PASSWORD_CHANGE").finally(() =>
      setIsConfirmingPin(false),
    );
  }

  function save(
    formValues: ChangePasswordFormValues,
    stepUpToken: string,
    canAskForPinAgain: boolean,
  ) {
    changePassword.mutate(
      {
        currentPassword: formValues.currentPassword,
        newPassword: formValues.password,
        stepUpToken,
      },
      {
        onSuccess({ payoutHoldUntil }) {
          allowLeaving();
          navigation.replace(
            "PasswordChanged",
            payoutHoldUntil ? { payoutHoldUntil } : undefined,
          );
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "STEP_UP_REQUIRED" && canAskForPinAgain) {
            // The token was spent or ran out: confirm again, retry once.
            void confirmWithPin().then((newStepUpToken) => {
              if (newStepUpToken !== null) {
                save(formValues, newStepUpToken, false);
              }
            });
            return;
          }
          setChangeError(error);
        },
      },
    );
  }

  const submit = handleSubmit(async (formValues) => {
    setChangeError(null);
    const stepUpToken = await confirmWithPin();
    if (stepUpToken === null) {
      // The PIN sheet was closed: stay on the form.
      return;
    }
    save(formValues, stepUpToken, true);
  }, announceFirstInvalidField);

  function signOutToReset() {
    allowLeaving();
    // The root navigator swaps to Sign in once the session is gone.
    signOut.mutate(undefined);
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s144.updatePassword}
            disabled={!formState.isValid || isOffline}
            isLoading={isSaving}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s144.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <View style={styles.form}>
        <View>
          <Controller
            control={control}
            name="currentPassword"
            render={({ field }) => (
              <RequiredPasswordField
                label={copy.s144.currentPasswordLabel}
                purpose="current"
                showPasswordLabel={copy.common.showPassword}
                hidePasswordLabel={copy.common.hidePassword}
                value={field.value}
                onChangeText={(enteredPassword) => {
                  field.onChange(enteredPassword);
                  if (isCurrentPasswordWrong) {
                    setChangeError(null);
                  }
                }}
                onBlur={field.onBlur}
                ref={field.ref}
                editable={!isSaving}
                error={
                  isCurrentPasswordWrong
                    ? copy.s144.wrongCurrentPassword
                    : undefined
                }
              />
            )}
          />
          <TextLink
            label={copy.s144.forgotIt}
            align="right"
            disabled={isSaving}
            onPress={() => setIsResetSheetOpen(true)}
          />
        </View>
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <RequiredPasswordField
              label={copy.s144.newPasswordLabel}
              purpose="new"
              showPasswordLabel={copy.common.showPassword}
              hidePasswordLabel={copy.common.hidePassword}
              value={field.value}
              onChangeText={(enteredPassword) => {
                field.onChange(enteredPassword);
                if (isNewPasswordRefused) {
                  setChangeError(null);
                }
              }}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSaving}
              error={
                isNewPasswordRefused && changeError
                  ? changeError.code === "PASSWORD_REUSED"
                    ? copy.s144.passwordReused
                    : passwordRefusalMessage(changeError)
                  : undefined
              }
            />
          )}
        />
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field }) => (
            <RequiredPasswordField
              label={copy.s144.confirmPasswordLabel}
              purpose="new"
              showPasswordLabel={copy.common.showPassword}
              hidePasswordLabel={copy.common.hidePassword}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSaving}
            />
          )}
        />
        <RuleChecklist items={checklist} stateLabels={RULE_STATE_LABELS} />
        {changeError && !isCurrentPasswordWrong && !isNewPasswordRefused ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={
              changeError.isNetworkError
                ? copy.states.offlineWrite
                : generalErrorMessage(changeError)
            }
          />
        ) : null}
      </View>
      <ConfirmSheet
        isOpen={isResetSheetOpen}
        onClose={() => setIsResetSheetOpen(false)}
        title={copy.s144.resetTitle}
        body={copy.s144.resetBody}
        confirmLabel={copy.s144.resetConfirm}
        cancelLabel={copy.common.cancel}
        isConfirming={signOut.isPending}
        onConfirm={signOutToReset}
      />
      {unsavedChangesPrompt}
    </Screen>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16, paddingTop: 8 },
  footer: { gap: 8 },
});
