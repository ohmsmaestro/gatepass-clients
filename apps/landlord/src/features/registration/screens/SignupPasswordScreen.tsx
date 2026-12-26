// 106 · Create a password (LandlordPassword.dc.html)
import type { AppError } from "@gatepass/api-client";
import {
  AppText,
  Banner,
  Button,
  Card,
  Checkbox,
  HeaderBar,
  PasswordField,
  RuleChecklist,
  Screen,
  StrengthMeter,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { z } from "zod";
import { useLandlordNavigation } from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { useRegistrationDraftStore } from "../../../shared/bootstrap/registrationDraft";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import {
  createPasswordChecklist,
  measurePasswordStrength,
  newPasswordFormSchema,
  passwordRefusalMessage,
} from "../../auth";
import { RegistrationProgress } from "../components/RegistrationProgress";
import { useCompleteSignup } from "../hooks/useSignup";
import { isConsentVersionOutdated } from "../model/signupConsents";
import { useLegalDocument } from "../../account";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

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

interface PasswordFormValues {
  password: string;
  confirmPassword: string;
  hasAgreed: boolean;
}

function isSignupTokenExpired(error: AppError): boolean {
  return (
    error.code === "VALIDATION_FAILED" &&
    error.details.some((errorDetail) => errorDetail.field === "signupToken")
  );
}

/**
 * Step 3 of 4. Creates the account: the names from 104, this password and
 * the Terms and Privacy consents. On success the session starts and the
 * root navigator moves to Create PIN, then 107.
 */
export function SignupPasswordScreen() {
  const navigation = useLandlordNavigation();
  const invite = useRegistrationDraftStore((draft) => draft.invite);
  const details = useRegistrationDraftStore((draft) => draft.details);
  const signupToken = useRegistrationDraftStore((draft) => draft.signupToken);
  const completeSignup = useCompleteSignup();
  // Read when 106 opens (SYSTEM_DESIGN section 4.2): each consent names
  // the version of the document the person was offered.
  const landlordTermsQuery = useLegalDocument("LANDLORD_TERMS");
  const refetchLandlordTerms = landlordTermsQuery.refetch;
  const privacyNoticeQuery = useLegalDocument("PRIVACY");
  const refetchPrivacyNotice = privacyNoticeQuery.refetch;
  const [completeError, setCompleteError] = useState<AppError | null>(null);
  const isCaretakerInvite = invite?.type === "CARETAKER";

  // The app only has the masked number (D-47), so "Doesn’t use your phone
  // number" is checked for an empty number here and decided by the platform.
  const formSchema = useMemo(
    () =>
      newPasswordFormSchema("").and(
        z.object({
          hasAgreed: z.boolean().refine((hasAgreed) => hasAgreed),
        }),
      ),
    [],
  );
  const { control, handleSubmit, formState } = useForm<PasswordFormValues>({
    resolver: zodResolver(formSchema),
    mode: "onChange",
    defaultValues: { password: "", confirmPassword: "", hasAgreed: false },
  });
  const password = useWatch({ control, name: "password" });
  const confirmPassword = useWatch({ control, name: "confirmPassword" });

  const strength = measurePasswordStrength(password);
  const checklist = createPasswordChecklist({
    password,
    confirmPassword,
    phone: "",
    serverError: completeError,
  });

  const hasExpired =
    signupToken === null ||
    details === null ||
    (completeError !== null &&
      (isSignupTokenExpired(completeError) ||
        INVITE_GONE_CODES.has(completeError.code)));
  const isRejectedByPolicy = completeError?.code === "PASSWORD_POLICY";
  const isConsentRefused = completeError?.code === "CONSENT_REQUIRED";

  const submit = handleSubmit((formValues) => {
    if (signupToken === null || details === null) {
      return;
    }
    setCompleteError(null);
    completeSignup.mutate(
      {
        signupToken,
        password: formValues.password,
        details,
        termsVersion: landlordTermsQuery.data?.version,
        privacyVersion: privacyNoticeQuery.data?.version,
      },
      {
        // The session change swaps the navigator, which clears the draft.
        onError: (thrownValue) => {
          const error = toAppError(thrownValue);
          if (isConsentVersionOutdated(error)) {
            // A document changed: the next try sends the versions in force.
            void refetchLandlordTerms();
            void refetchPrivacyNotice();
          }
          setCompleteError(error);
        },
      },
    );
  }, announceFirstInvalidField);

  let errorMessage: string | undefined;
  if (completeError !== null && !isRejectedByPolicy && !hasExpired) {
    if (isConsentRefused) {
      errorMessage = copy.s106.consentRequired;
    } else if (isConsentVersionOutdated(completeError)) {
      errorMessage = copy.s106.consentOutdated;
    } else if (completeError.code === "NAME_REQUIRED") {
      errorMessage = copy.s106.nameRequired;
    } else {
      errorMessage = generalErrorMessage(completeError);
    }
  }

  const isSubmitting = completeSignup.isPending;
  const isOffline = useWritesDisabledOffline();

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s106.continueLabel}
            disabled={!formState.isValid || hasExpired || isOffline}
            isLoading={isSubmitting}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s106.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <RegistrationProgress
          step={3}
          totalSteps={isCaretakerInvite ? 3 : 4}
          label={
            isCaretakerInvite
              ? copy.s106.caretakerStepLabel
              : copy.s106.stepLabel
          }
        />
        {hasExpired ? (
          <View style={styles.expired}>
            <Banner
              tone="check"
              announce="alert"
              message={copy.s106.signupExpired}
            />
            <Button
              label={copy.s106.openInvite}
              variant="secondary"
              dimension="medium"
              onPress={() => navigation.popTo("InviteLanding")}
            />
          </View>
        ) : null}
        <View style={styles.passwordBlock}>
          <Controller
            control={control}
            name="password"
            render={({ field }) => (
              <PasswordField
                label={copy.s106.passwordLabel}
                purpose="new"
                showPasswordLabel={copy.common.showPassword}
                hidePasswordLabel={copy.common.hidePassword}
                value={field.value}
                onChangeText={(enteredPassword) => {
                  field.onChange(enteredPassword);
                  setCompleteError(null);
                }}
                onBlur={field.onBlur}
                ref={field.ref}
                editable={!isSubmitting}
                // The platform's own words for a policy refusal.
                error={
                  isRejectedByPolicy && completeError
                    ? passwordRefusalMessage(completeError)
                    : undefined
                }
              />
            )}
          />
          <StrengthMeter
            filledCount={strength.level}
            label={strength.label}
            accessibilityLabel={copy.s106.strengthLabel}
          />
        </View>
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field }) => (
            <PasswordField
              label={copy.s106.confirmPasswordLabel}
              purpose="new"
              showPasswordLabel={copy.common.showPassword}
              hidePasswordLabel={copy.common.hidePassword}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isSubmitting}
            />
          )}
        />
        <RuleChecklist items={checklist} stateLabels={RULE_STATE_LABELS} />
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
                    setCompleteError(null);
                  }
                }}
                accessibilityLabel={
                  isCaretakerInvite
                    ? copy.s106.caretakerConsentAccessibilityLabel
                    : copy.s106.consentAccessibilityLabel
                }
                isDisabled={isSubmitting}
                hasError={isConsentRefused}
              >
                <AppText variant="bodySmall">
                  {copy.s106.consentStart}
                  <AppText
                    variant="bodySmall"
                    weight="bold"
                    accessibilityRole="link"
                    onPress={() => navigation.navigate("Terms")}
                  >
                    {isCaretakerInvite
                      ? copy.s106.caretakerConsentTerms
                      : copy.s106.consentTerms}
                  </AppText>
                  {copy.s106.consentAnd}
                  <AppText
                    variant="bodySmall"
                    weight="bold"
                    accessibilityRole="link"
                    onPress={() => navigation.navigate("PrivacyPolicy")}
                  >
                    {copy.s106.consentPrivacy}
                  </AppText>
                  {isCaretakerInvite
                    ? copy.s106.caretakerConsentEnd
                    : copy.s106.consentEnd}
                </AppText>
              </Checkbox>
            )}
          />
        </Card>
        {errorMessage ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={errorMessage}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingTop: 8, paddingBottom: 16 },
  passwordBlock: { gap: 10 },
  expired: { gap: 10 },
  footer: { gap: 8 },
});
