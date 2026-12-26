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
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { NO_LANDLORD_ACCESS_CODE } from "../hooks/useSessionEntry";
import { type SignInOutcome, useSignIn } from "../hooks/useSignIn";
import {
  type SignInFormInput,
  type SignInFormValues,
  signInFormSchema,
} from "../model/signInForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

const NATIONAL_PREFIX_LENGTH = "+234".length;

interface SignInFormProps {
  /**
   * `signIn` is screen 100. `unlock` is the password prompt of the lock
   * screen: the number is the remembered one and cannot be changed.
   */
  mode: "signIn" | "unlock";
  /** E.164 number remembered on this phone, used to prefill the field. */
  rememberedPhone: string | null;
  /** Shown above the fields (banners). */
  notice?: ReactNode;
  onSignedIn: () => void;
  onNewDevice: (
    challenge: Extract<SignInOutcome, { kind: "newDevice" }>["challenge"],
  ) => void;
  onForgotPasswordPress?: (phone: string | undefined) => void;
  /** The account signed in but has no landlord or caretaker membership. */
  onNoLandlordAccess?: () => void;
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

/** The words for a sign-in that an invite stopped (accepting it on this account). */
function inviteRefusalMessage(error: AppError): string | undefined {
  if (error.code === "INVITE_PHONE_MISMATCH") {
    return copy.s103.phoneMismatch;
  }
  if (error.code === "INVITE_EXPIRED") {
    return copy.s103.expiredNoName;
  }
  return undefined;
}

/**
 * Phone and password fields with every state of 100 · Landlord sign in:
 * typing, submitting, wrong password ("… 2 tries left."), account locked
 * until a time (with "Reset password"), no landlord account, and offline
 * (the button is off and says why; SYSTEM_DESIGN section 12).
 */
export function SignInForm({
  mode,
  rememberedPhone,
  notice,
  onSignedIn,
  onNewDevice,
  onForgotPasswordPress,
  onNoLandlordAccess,
}: SignInFormProps) {
  const signIn = useSignIn();
  const isOffline = useWritesDisabledOffline();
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

  function enteredPhone(): string | undefined {
    const parsedPhone = signInFormSchema.shape.phone.safeParse(
      getValues("phone"),
    );
    return parsedPhone.success ? parsedPhone.data : undefined;
  }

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
        if (error.code === NO_LANDLORD_ACCESS_CODE && onNoLandlordAccess) {
          onNoLandlordAccess();
          return;
        }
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
  }, announceFirstInvalidField);

  let passwordMessage: string | undefined;
  let alertMessage: string | undefined;
  if (signInError !== null) {
    if (isWrongPassword) {
      passwordMessage = copy.s100.wrongPassword(
        signInError.numberDetail("triesLeft"),
      );
    } else if (signInError.code === "AUTH_ACCOUNT_LOCKED") {
      alertMessage = isAccountLocked
        ? lockedUntil === null
          ? copy.s100.accountLockedNoTime
          : copy.s100.accountLocked(formatTime(lockedUntil))
        : undefined;
    } else if (signInError.isNetworkError) {
      alertMessage =
        mode === "unlock" ? copy.s100.unlockOffline : copy.s100.offline;
    } else if (signInError.code !== "VALIDATION_FAILED") {
      alertMessage =
        inviteRefusalMessage(signInError) ?? generalErrorMessage(signInError);
    }
  }

  return (
    <View style={styles.form}>
      {notice}
      {alertMessage ? (
        <View style={styles.alertBlock}>
          <Banner tone="deny" announce="alert" message={alertMessage} />
          {isAccountLocked && onForgotPasswordPress ? (
            <TextLink
              label={copy.s100.resetPassword}
              align="left"
              onPress={() => onForgotPasswordPress(enteredPhone())}
            />
          ) : null}
        </View>
      ) : null}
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
              ref={field.ref}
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
          {copy.s100.unlockSubHeading(
            rememberedPhone ? maskPhone(rememberedPhone) : "",
          )}
        </AppText>
      )}
      <Controller
        control={control}
        name="password"
        render={({ field }) => (
          <PasswordField
            label={copy.s100.passwordLabel}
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
            ref={field.ref}
            editable={!isSubmitting}
            error={passwordMessage}
            returnKeyType="go"
            onSubmitEditing={() => void submit()}
          />
        )}
      />
      {onForgotPasswordPress ? (
        <TextLink
          label={copy.s100.forgotPassword}
          align="right"
          disabled={isSubmitting}
          onPress={() => onForgotPasswordPress(enteredPhone())}
        />
      ) : null}
      <View style={styles.submitBlock}>
        <OfflineWriteNotice />
        <Button
          label={mode === "unlock" ? copy.s100.unlockSubmit : copy.s100.submit}
          isLoading={isSubmitting}
          disabled={!formState.isValid || isAccountLocked || isOffline}
          onPress={() => void submit()}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  alertBlock: { gap: 0 },
  submitBlock: { gap: 8 },
});
