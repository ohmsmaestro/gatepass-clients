// 11 · Create a password (CreatePassword.dc.html)
import type { AppError } from "@gatepass/api-client";
import { checkMobilePassword } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  Checkbox,
  HeaderBar,
  PasswordField,
  ProgressSegments,
  RuleChecklist,
  Screen,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { z } from "zod";
import { environment } from "../../../app/env";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useSignupFlowStore } from "../../../state/signupFlow";
import {
  createPasswordChecklist,
  passwordRefusalMessage,
} from "../../auth/shared";
import { isLegalVersionOutdated, useCompleteSignup } from "../hooks/useSignup";

const RULE_STATE_LABELS = {
  met: copy.common.ruleMet,
  pending: copy.common.rulePending,
  failed: copy.common.ruleFailed,
};

/** The invite ended while the person was choosing a password. */
const INVITE_GONE_CODES: ReadonlySet<string> = new Set([
  "INVITE_EXPIRED",
  "INVITE_NOT_FOUND",
  "INVALID_STATE_TRANSITION",
]);

/**
 * The sign-up cannot be finished from this screen. An unknown, used or
 * expired sign-up token is answered `VALIDATION_FAILED` with
 * `details: [{ field: "signupToken", issue: "EXPIRED" }]`.
 */
function hasSignupEnded(error: AppError): boolean {
  return (
    error.fieldIssue("signupToken") !== undefined ||
    INVITE_GONE_CODES.has(error.code)
  );
}

interface CreatePasswordFormValues {
  password: string;
  confirmPassword: string;
  hasAgreed: boolean;
}

function createPasswordFormSchema(phone: string) {
  return z
    .object({
      password: z
        .string()
        .refine((password) => checkMobilePassword(password, phone).isValid),
      confirmPassword: z.string(),
      // Not ticked for the user (NDPA: consent is a positive act).
      hasAgreed: z.boolean().refine((hasAgreed) => hasAgreed),
    })
    .refine((values) => values.password === values.confirmPassword, {
      path: ["confirmPassword"],
    });
}

export function CreatePassword() {
  const navigation = useTenantNavigation();
  const phone = useSignupFlowStore((signupFlow) => signupFlow.phone) ?? "";
  const signupToken = useSignupFlowStore(
    (signupFlow) => signupFlow.signupToken,
  );
  const completeSignup = useCompleteSignup();
  const [signupError, setSignupError] = useState<AppError | null>(null);

  const formSchema = useMemo(() => createPasswordFormSchema(phone), [phone]);
  const { control, handleSubmit, formState } =
    useForm<CreatePasswordFormValues>({
      resolver: zodResolver(formSchema),
      mode: "onChange",
      defaultValues: { password: "", confirmPassword: "", hasAgreed: false },
    });
  const password = useWatch({ control, name: "password" });
  const confirmPassword = useWatch({ control, name: "confirmPassword" });
  const hasAgreed = useWatch({ control, name: "hasAgreed" });

  const isSignupExpired =
    (signupToken === null && !environment.designPreview) ||
    (signupError !== null && hasSignupEnded(signupError));
  const isRejectedByPolicy = signupError?.code === "PASSWORD_POLICY";
  // The Terms or the Privacy notice changed after they were read.
  const isLegalOutdated =
    signupError !== null && isLegalVersionOutdated(signupError);
  const isConsentRefused =
    signupError?.code === "CONSENT_REQUIRED" || isLegalOutdated;
  const hasMismatch =
    confirmPassword.length > 0 &&
    password !== confirmPassword &&
    formState.touchedFields.confirmPassword === true;

  const submit = handleSubmit((formValues) => {
    if (signupToken === null) {
      return;
    }
    setSignupError(null);
    completeSignup.mutate(
      {
        signupToken,
        password: formValues.password,
        hasAgreedToTermsAndPrivacy: formValues.hasAgreed,
      },
      { onError: (thrownValue) => setSignupError(toAppError(thrownValue)) },
    );
  });

  const arePasswordsReady =
    checkMobilePassword(password, phone).isValid &&
    password === confirmPassword;
  // The platform refused the consents it was sent (`CONSENT_REQUIRED`).
  const shouldShowConsentError = isConsentRefused;

  return (
    <Screen
      margin="flow"
      footer={
        <Button
          label={copy.createPassword.continueLabel}
          // Every rule met, both entries the same and the consent ticked
          // (TEN-132).
          disabled={!arePasswordsReady || !hasAgreed || isSignupExpired}
          isLoading={completeSignup.isPending}
          onPress={() => void submit()}
        />
      }
    >
      <HeaderBar
        title={copy.createPassword.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <AppText tone="secondary">{copy.createPassword.body}</AppText>
        <ProgressSegments
          filledCount={2}
          accessibilityLabel={copy.createPassword.progressLabel}
        />
        {isSignupExpired ? (
          <Banner tone="check" announce="alert">
            {copy.createPassword.signupExpired}{" "}
            <AppText
              variant="bodySmall"
              weight="bold"
              tone="check"
              accessibilityRole="link"
              onPress={() => navigation.popTo("JoinInvite")}
              style={styles.inlineLink}
            >
              {copy.signIn.joinWithInvite}
            </AppText>
          </Banner>
        ) : null}
        <Controller
          control={control}
          name="password"
          render={({ field }) => (
            <PasswordField
              label={copy.createPassword.passwordLabel}
              purpose="new"
              showPasswordLabel={copy.common.showPassword}
              hidePasswordLabel={copy.common.hidePassword}
              value={field.value}
              onChangeText={(enteredPassword) => {
                field.onChange(enteredPassword);
                setSignupError(null);
              }}
              onBlur={field.onBlur}
              editable={!completeSignup.isPending}
              error={
                isRejectedByPolicy && signupError
                  ? passwordRefusalMessage(signupError)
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
              label={copy.createPassword.confirmPasswordLabel}
              purpose="new"
              showPasswordLabel={copy.common.showPassword}
              hidePasswordLabel={copy.common.hidePassword}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              editable={!completeSignup.isPending}
              error={hasMismatch ? copy.createPassword.mismatch : undefined}
            />
          )}
        />
        <RuleChecklist
          items={createPasswordChecklist({
            password,
            phone,
            serverError: signupError,
          })}
          stateLabels={RULE_STATE_LABELS}
        />
        <Card>
          <Controller
            control={control}
            name="hasAgreed"
            render={({ field }) => (
              <Checkbox
                isChecked={field.value}
                onChangeChecked={(isChecked) => {
                  field.onChange(isChecked);
                  if (isConsentRefused) {
                    setSignupError(null);
                  }
                }}
                accessibilityLabel={
                  copy.createPassword.consentAccessibilityLabel
                }
                isDisabled={completeSignup.isPending}
                hasError={shouldShowConsentError}
              >
                <AppText variant="bodySmall">
                  {copy.createPassword.consentStart}
                  <AppText
                    variant="bodySmall"
                    weight="bold"
                    accessibilityRole="link"
                    onPress={() =>
                      navigation.navigate("LegalDocument", { type: "TERMS" })
                    }
                  >
                    {copy.createPassword.consentTerms}
                  </AppText>
                  {copy.createPassword.consentAnd}
                  <AppText
                    variant="bodySmall"
                    weight="bold"
                    accessibilityRole="link"
                    onPress={() =>
                      navigation.navigate("LegalDocument", { type: "PRIVACY" })
                    }
                  >
                    {copy.createPassword.consentPrivacy}
                  </AppText>
                  {copy.createPassword.consentEnd}
                </AppText>
              </Checkbox>
            )}
          />
        </Card>
        {shouldShowConsentError ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={
              isLegalOutdated
                ? copy.createPassword.consentOutdated
                : copy.createPassword.consentRequired
            }
          />
        ) : null}
        {signupError &&
        !isRejectedByPolicy &&
        !isConsentRefused &&
        !isSignupExpired ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={generalErrorMessage(signupError)}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: 16 },
  inlineLink: { textDecorationLine: "underline" },
});
