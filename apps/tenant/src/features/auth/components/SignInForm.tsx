import type { AppError } from "@gatepass/api-client";
import {
  formatNationalPhoneInput,
  formatTime,
  maskPhone,
} from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  PasswordField,
  PhoneField,
  TextLink,
  useCountdown,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { type ReactNode, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { type SignInOutcome, useSignIn } from "../hooks/useSignIn";
import {
  type SignInFormInput,
  type SignInFormValues,
  signInFormSchema,
} from "../model/signInForm";

const NATIONAL_PREFIX_LENGTH = "+234".length;

interface SignInFormProps {
  /**
   * `signIn` is screen 02. `unlock` is the password prompt of the lock
   * screen: the number is the remembered one and cannot be changed.
   */
  mode: "signIn" | "unlock";
  /** E.164 number remembered on this phone, used to prefill the field. */
  rememberedPhone: string | null;
  /** Shown between the heading and the fields (banners). */
  notice?: ReactNode;
  onSignedIn: () => void;
  onNewDevice: (
    challenge: Extract<SignInOutcome, { kind: "newDevice" }>["challenge"],
  ) => void;
  onForgotPasswordPress?: (phone: string | undefined) => void;
}

function lockedUntilTime(error: AppError | null): number | null {
  if (error === null || error.code !== "AUTH_ACCOUNT_LOCKED") {
    return null;
  }
  const lockedUntilText = error.textDetail("lockedUntil");
  if (lockedUntilText === undefined) {
    return null;
  }
  const lockedUntil = new Date(lockedUntilText).getTime();
  return Number.isNaN(lockedUntil) ? null : lockedUntil;
}

/**
 * Phone and password fields with every state of 02 · Sign in: typing,
 * submitting, wrong password ("… 2 tries left." and "Try again"), account
 * locked until a time, and offline.
 */
export function SignInForm({
  mode,
  rememberedPhone,
  notice,
  onSignedIn,
  onNewDevice,
  onForgotPasswordPress,
}: SignInFormProps) {
  const signIn = useSignIn();
  const [signInError, setSignInError] = useState<AppError | null>(null);

  const { control, handleSubmit, formState, setError, getValues } = useForm<
    SignInFormInput,
    unknown,
    SignInFormValues
  >({
    resolver: zodResolver(signInFormSchema),
    mode: "onChange",
    defaultValues: {
      phone: rememberedPhone
        ? formatNationalPhoneInput(
            rememberedPhone.slice(NATIONAL_PREFIX_LENGTH),
          )
        : "",
      password: "",
    },
  });

  const lockedUntil = lockedUntilTime(signInError);
  const lockSecondsLeft = useCountdown(lockedUntil);
  const isAccountLocked =
    signInError?.code === "AUTH_ACCOUNT_LOCKED" &&
    (lockedUntil === null || lockSecondsLeft > 0);
  const isWrongPassword = signInError?.code === "AUTH_INVALID_CREDENTIALS";
  const isSubmitting = signIn.isPending;

  const submit = handleSubmit((formValues) => {
    setSignInError(null);
    signIn.mutate(formValues, {
      onSuccess(outcome) {
        if (outcome.kind === "signedIn") {
          onSignedIn();
        } else {
          onNewDevice(outcome.challenge);
        }
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        if (error.code === "VALIDATION_FAILED") {
          for (const errorDetail of error.details) {
            if (errorDetail.field === "phone") {
              setError("phone", { message: copy.common.phoneInvalid });
            }
          }
        }
        setSignInError(error);
      },
    });
  });

  let alertMessage: string | undefined;
  if (signInError !== null) {
    if (isWrongPassword) {
      alertMessage = copy.signIn.wrongPassword(
        signInError.numberDetail("triesLeft"),
      );
    } else if (signInError.code === "AUTH_ACCOUNT_LOCKED") {
      alertMessage = isAccountLocked
        ? lockedUntil === null
          ? copy.signIn.accountLockedNoTime
          : copy.signIn.accountLocked(formatTime(lockedUntil))
        : undefined;
    } else if (signInError.isNetworkError) {
      alertMessage =
        mode === "unlock" ? copy.signIn.unlockOffline : copy.signIn.offline;
    } else if (signInError.code !== "VALIDATION_FAILED") {
      alertMessage = generalErrorMessage(signInError);
    }
  }

  const submitLabel = isWrongPassword
    ? copy.common.tryAgain
    : mode === "unlock"
      ? copy.signIn.unlockSubmit
      : copy.signIn.submit;

  return (
    <View style={styles.form}>
      {notice}
      {mode === "signIn" ? (
        <Controller
          control={control}
          name="phone"
          render={({ field, fieldState }) => (
            <PhoneField
              label={copy.common.phoneNumberLabel}
              value={field.value}
              onChangeValue={field.onChange}
              onBlur={field.onBlur}
              editable={!isSubmitting}
              error={
                fieldState.error && fieldState.isTouched
                  ? copy.common.phoneInvalid
                  : undefined
              }
            />
          )}
        />
      ) : (
        <AppText tone="secondary">
          {copy.signIn.unlockSubHeading(
            rememberedPhone ? maskPhone(rememberedPhone) : "",
          )}
        </AppText>
      )}
      <View style={styles.passwordBlock}>
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <PasswordField
              label={copy.signIn.passwordLabel}
              purpose="current"
              showPasswordLabel={copy.common.showPassword}
              hidePasswordLabel={copy.common.hidePassword}
              value={field.value}
              onChangeText={(enteredPassword) => {
                field.onChange(enteredPassword);
                if (isWrongPassword) {
                  setSignInError(null);
                }
              }}
              onBlur={field.onBlur}
              editable={!isSubmitting}
              isInvalid={isWrongPassword}
              returnKeyType="go"
              onSubmitEditing={() => void submit()}
            />
          )}
        />
        {alertMessage ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={alertMessage}
          />
        ) : null}
      </View>
      {onForgotPasswordPress ? (
        <TextLink
          label={copy.signIn.forgotPassword}
          align="right"
          disabled={isSubmitting}
          onPress={() => {
            const parsedPhone = signInFormSchema.shape.phone.safeParse(
              getValues("phone"),
            );
            onForgotPasswordPress(
              parsedPhone.success ? parsedPhone.data : undefined,
            );
          }}
        />
      ) : null}
      <Button
        label={submitLabel}
        isLoading={isSubmitting}
        disabled={!formState.isValid || isAccountLocked}
        onPress={() => void submit()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  passwordBlock: { gap: 8 },
});
