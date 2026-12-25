// 10 · Welcome and sign in (Onboarding.dc.html), step 1: phone
import type { AppError } from "@gatepass/api-client";
import { nigerianPhoneSchema } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  HeaderBar,
  PhoneField,
  Screen,
  TextLink,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { z } from "zod";
import { environment } from "../../../app/env";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useSignupFlowStore } from "../../../state/signupFlow";
import { useStartSignup } from "../hooks/useSignup";

const signupPhoneFormSchema = z.object({ phone: nigerianPhoneSchema });
type SignupPhoneFormInput = z.input<typeof signupPhoneFormSchema>;
type SignupPhoneFormValues = z.output<typeof signupPhoneFormSchema>;

/** `INVALID_STATE_TRANSITION`: the invite was already used or was cancelled. */
const INVITE_GONE_CODES: ReadonlySet<string> = new Set([
  "INVITE_EXPIRED",
  "INVITE_NOT_FOUND",
  "INVALID_STATE_TRANSITION",
]);

export function SignupPhone() {
  const navigation = useTenantNavigation();
  const inviteCode = useSignupFlowStore((signupFlow) => signupFlow.inviteCode);
  const invite = useSignupFlowStore((signupFlow) => signupFlow.invite);
  const startSignup = useStartSignup();
  const [startError, setStartError] = useState<AppError | null>(null);

  const { control, handleSubmit, formState } = useForm<
    SignupPhoneFormInput,
    unknown,
    SignupPhoneFormValues
  >({
    resolver: zodResolver(signupPhoneFormSchema),
    mode: "onChange",
    defaultValues: { phone: "" },
  });

  // Without an accepted invite there is nothing to sign up to.
  const isInviteMissing = inviteCode === null && !environment.designPreview;
  useEffect(() => {
    if (isInviteMissing) {
      navigation.replace("JoinInvite");
    }
  }, [isInviteMissing, navigation]);

  const submit = handleSubmit(({ phone }) => {
    if (inviteCode === null) {
      return;
    }
    setStartError(null);
    startSignup.mutate(
      { inviteCode, phone },
      {
        onSuccess(challenge) {
          useSignupFlowStore.getState().startChallenge(phone, challenge);
          navigation.navigate("SignupOtp");
        },
        onError: (thrownValue) => setStartError(toAppError(thrownValue)),
      },
    );
  });

  const isPhoneMismatch = startError?.code === "INVITE_PHONE_MISMATCH";
  const isPhoneInUse = startError?.code === "PHONE_IN_USE";
  const isInviteGone =
    startError !== null && INVITE_GONE_CODES.has(startError.code);

  return (
    <Screen
      margin="flow"
      footer={
        <Button
          label={copy.signupPhone.sendCode}
          disabled={!formState.isValid}
          isLoading={startSignup.isPending}
          onPress={() => void submit()}
        />
      }
    >
      <HeaderBar
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <View style={styles.heading}>
          <AppText variant="flowHeading">{copy.signupPhone.heading}</AppText>
          <AppText tone="secondary">
            {invite?.type === "HOUSEHOLD"
              ? copy.signupPhone.subHeadingHousehold
              : copy.signupPhone.subHeading}
          </AppText>
        </View>
        <Controller
          control={control}
          name="phone"
          render={({ field, fieldState }) => (
            <PhoneField
              label={copy.common.phoneNumberLabel}
              value={field.value}
              onChangeValue={(enteredPhone) => {
                field.onChange(enteredPhone);
                setStartError(null);
              }}
              onBlur={field.onBlur}
              editable={!startSignup.isPending}
              autoFocus
              helperText={copy.signupPhone.helper}
              error={
                isPhoneMismatch
                  ? copy.signupPhone.phoneMismatch
                  : fieldState.error && fieldState.isTouched
                    ? copy.common.phoneInvalid
                    : undefined
              }
            />
          )}
        />
        {isPhoneInUse ? (
          <Banner tone="check" announce="alert">
            {copy.signupPhone.phoneInUse}{" "}
            <AppText
              variant="bodySmall"
              weight="bold"
              tone="check"
              accessibilityRole="link"
              onPress={() => navigation.navigate("SignIn")}
              style={styles.inlineLink}
            >
              {copy.signupPhone.phoneInUseSignIn}
            </AppText>
            {copy.signupPhone.phoneInUseAfter}
          </Banner>
        ) : null}
        {isInviteGone ? (
          <Banner
            tone="check"
            announce="alert"
            message={copy.signupPhone.inviteGone}
          />
        ) : null}
        {startError && !isPhoneMismatch && !isPhoneInUse && !isInviteGone ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={generalErrorMessage(startError)}
          />
        ) : null}
        <TextLink
          align="left"
          leadingText={copy.signupPhone.noInviteYet}
          label={copy.signupPhone.askLandlord}
          onPress={() => navigation.navigate("NoInvite")}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingTop: 8 },
  heading: { gap: 6 },
  inlineLink: { textDecorationLine: "underline" },
});
