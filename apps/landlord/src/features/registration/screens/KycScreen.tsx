// 107 · Verify your identity (LandlordKyc.dc.html)
import type { AppError } from "@gatepass/api-client";
import {
  formatDateOfBirthInput,
  formatIdentityNumberInput,
  maskIdentityNumber,
  parseDateOfBirth,
  parseIdentityNumber,
} from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  HeaderBar,
  Screen,
  SegmentedControl,
  TextField,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useRef, useState } from "react";
import { usePreventScreenCapture } from "expo-screen-capture";
import { Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { useLandlordNavigation } from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { resolveLandlordContext } from "../../../shared/bootstrap/landlordContext";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { RegistrationProgress } from "../components/RegistrationProgress";
import {
  type IdentityMethod,
  useIdentityPoll,
  useVerifyIdentity,
} from "../hooks/useIdentityCheck";
import {
  type IdentityFormValues,
  identityFormSchema,
} from "../model/identityForm";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

const METHOD_OPTIONS = [
  { value: "BVN", label: copy.s107.bvn },
  { value: "NIN", label: copy.s107.nin },
] as const;

const IDENTITY_NUMBER_DISPLAY_LENGTH = "2214 1234 093".length;
const DATE_OF_BIRTH_DISPLAY_LENGTH = "14 / 03 / 1968".length;

/**
 * Step 4 of 4, and the gate of the main app: it cannot be skipped. The BVN
 * or NIN exists only in this screen's form state while it is typed; it is
 * cleared as soon as the check settles and is never stored or logged.
 */
export function KycScreen() {
  // The identity number is on this screen (SYSTEM_DESIGN section 13).
  usePreventScreenCapture("identity-check");
  const navigation = useLandlordNavigation();
  const isOffline = useWritesDisabledOffline();
  const { verifyMutation, recordVerified } = useVerifyIdentity();
  const [checkError, setCheckError] = useState<AppError | null>(null);
  const [hasMismatch, setHasMismatch] = useState(false);
  const [isNumberFocused, setIsNumberFocused] = useState(false);
  const pendingMethod = useRef<IdentityMethod>("BVN");

  const { control, handleSubmit, formState, resetField } =
    useForm<IdentityFormValues>({
      resolver: zodResolver(identityFormSchema),
      mode: "onChange",
      defaultValues: { method: "BVN", identityNumber: "", dateOfBirth: "" },
    });
  const method = useWatch({ control, name: "method" });

  const showVerified = useCallback(
    (legalName: string, verifiedMethod: IdentityMethod) => {
      navigation.replace("KycSuccess", { legalName, method: verifiedMethod });
    },
    [navigation],
  );

  const { pollState, startPolling } = useIdentityPoll({
    onVerified(legalName) {
      void recordVerified(legalName, pendingMethod.current).then(() =>
        showVerified(legalName, pendingMethod.current),
      );
    },
    onFailed() {
      setHasMismatch(true);
    },
  });

  // A check that was still running when the app was closed is picked up.
  const isCheckPendingOnAccount = useSessionStore((session) => {
    const landlordContext = resolveLandlordContext(session.memberships);
    return (
      landlordContext?.role === "LANDLORD" &&
      landlordContext.kycStatus === "PENDING"
    );
  });
  useEffect(() => {
    if (isCheckPendingOnAccount) {
      startPolling();
    }
  }, [isCheckPendingOnAccount, startPolling]);

  const submit = handleSubmit((formValues) => {
    const identityNumber = parseIdentityNumber(formValues.identityNumber);
    const dateOfBirth = parseDateOfBirth(formValues.dateOfBirth);
    if (identityNumber === null || dateOfBirth === null) {
      return;
    }
    setCheckError(null);
    setHasMismatch(false);
    pendingMethod.current = formValues.method;
    verifyMutation.mutate(
      { method: formValues.method, identityNumber, dateOfBirth },
      {
        onSuccess(outcome) {
          // Settled: the number leaves the form.
          resetField("identityNumber");
          if (outcome.kind === "verified") {
            showVerified(outcome.legalName, outcome.method);
          } else if (outcome.kind === "pending") {
            startPolling();
          } else {
            setHasMismatch(true);
          }
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          // The provider being down is not an answer: the input is kept so
          // the same details can be sent again.
          if (error.code !== "KYC_PROVIDER_UNAVAILABLE") {
            resetField("identityNumber");
          }
          setCheckError(error);
        },
      },
    );
  }, announceFirstInvalidField);

  const isChecking = verifyMutation.isPending || pollState === "polling";
  const hasNoAttemptsLeft = checkError?.code === "KYC_ATTEMPTS_EXCEEDED";
  const isProviderUnavailable = checkError?.code === "KYC_PROVIDER_UNAVAILABLE";
  const isMismatch = hasMismatch || checkError?.code === "KYC_MISMATCH";
  const attemptsLeft = checkError?.numberDetail("attemptsLeft");

  let generalMessage: string | undefined;
  if (
    checkError !== null &&
    !isMismatch &&
    !hasNoAttemptsLeft &&
    !isProviderUnavailable
  ) {
    generalMessage = generalErrorMessage(checkError);
  }

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={isChecking ? copy.s107.verifying : copy.s107.verify}
            disabled={
              !formState.isValid || isChecking || hasNoAttemptsLeft || isOffline
            }
            isLoading={isChecking}
            onPress={() => void submit()}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s107.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.canGoBack() ? navigation.goBack : undefined}
      />
      <View style={styles.content}>
        <AppText tone="secondary">{copy.s107.intro}</AppText>
        <RegistrationProgress
          step={4}
          totalSteps={4}
          label={copy.s107.stepLabel}
        />
        <View style={styles.method}>
          <AppText variant="eyebrow" tone="secondary">
            {copy.s107.verifyWith}
          </AppText>
          <Controller
            control={control}
            name="method"
            render={({ field }) => (
              <SegmentedControl<IdentityMethod>
                accessibilityLabel={copy.s107.verifyWith}
                options={METHOD_OPTIONS}
                value={field.value}
                isDisabled={isChecking}
                onChangeValue={(chosenMethod) => {
                  field.onChange(chosenMethod);
                  // A BVN is not a NIN: the number starts again.
                  resetField("identityNumber");
                }}
              />
            )}
          />
        </View>
        <Controller
          control={control}
          name="identityNumber"
          render={({ field, fieldState }) => {
            const completeNumber = parseIdentityNumber(field.value);
            return (
              <TextField
                label={
                  method === "BVN" ? copy.s107.bvnLabel : copy.s107.ninLabel
                }
                // Masked once the field is left: "2214 •••• 093".
                value={
                  !isNumberFocused && completeNumber !== null
                    ? maskIdentityNumber(completeNumber)
                    : field.value
                }
                onChangeText={(enteredText) => {
                  field.onChange(formatIdentityNumberInput(enteredText));
                  setHasMismatch(false);
                  if (checkError?.code === "KYC_MISMATCH") {
                    setCheckError(null);
                  }
                }}
                onFocus={() => setIsNumberFocused(true)}
                onBlur={() => {
                  setIsNumberFocused(false);
                  field.onBlur();
                }}
                editable={!isChecking}
                keyboardType="number-pad"
                maxLength={IDENTITY_NUMBER_DISPLAY_LENGTH}
                autoComplete="off"
                autoCorrect={false}
                importantForAutofill="no"
                helperText={
                  method === "BVN" ? copy.s107.bvnHint : copy.s107.ninHint
                }
                error={
                  fieldState.isTouched && field.value.length > 0
                    ? fieldState.error?.message
                    : undefined
                }
              />
            );
          }}
        />
        <Controller
          control={control}
          name="dateOfBirth"
          render={({ field, fieldState }) => (
            <TextField
              label={copy.s107.dateOfBirthLabel}
              value={field.value}
              onChangeText={(enteredText) =>
                field.onChange(formatDateOfBirthInput(enteredText))
              }
              onBlur={field.onBlur}
              ref={field.ref}
              editable={!isChecking}
              keyboardType="number-pad"
              placeholder={copy.s107.dateOfBirthPlaceholder}
              maxLength={DATE_OF_BIRTH_DISPLAY_LENGTH}
              autoComplete="off"
              error={
                fieldState.isTouched && field.value.length > 0
                  ? fieldState.error?.message
                  : undefined
              }
            />
          )}
        />
        {isMismatch ? (
          <Banner tone="deny" announce="alert">
            {copy.s107.mismatch}
            {attemptsLeft !== undefined
              ? ` ${copy.s107.attemptsLeft(attemptsLeft)}`
              : ""}
          </Banner>
        ) : null}
        {hasNoAttemptsLeft ? (
          <Banner
            tone="deny"
            announce="alert"
            message={copy.s107.attemptsExceeded}
          />
        ) : null}
        {isProviderUnavailable ? (
          <View style={styles.retry}>
            <Banner
              tone="check"
              announce="alert"
              message={copy.s107.providerUnavailable}
            />
            <Button
              label={copy.common.tryAgain}
              variant="secondary"
              dimension="medium"
              disabled={!formState.isValid || isOffline}
              onPress={() => void submit()}
            />
          </View>
        ) : null}
        {pollState === "timedOut" ? (
          <View style={styles.retry}>
            <Banner tone="check" message={copy.s107.stillVerifying} />
            <Button
              label={copy.s107.checkAgain}
              variant="secondary"
              dimension="medium"
              onPress={startPolling}
            />
          </View>
        ) : null}
        {generalMessage ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={generalMessage}
          />
        ) : null}
        <Banner tone="neutral" icon="lock" message={copy.s107.reassurance} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingTop: 8, paddingBottom: 16 },
  method: { gap: 8 },
  retry: { gap: 10 },
  footer: { gap: 8 },
});
