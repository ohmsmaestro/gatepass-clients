// 109 · Payout account (PayoutSetup.dc.html)
import type { AppError } from "@gatepass/api-client";
import { formatNubanInput, parseNuban } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  HeaderBar,
  PickerField,
  Screen,
  SegmentedControl,
  TextField,
  ToggleRow,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { usePreventScreenCapture } from "expo-screen-capture";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { useLandlordNavigation } from "../../../navigation/types";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { useRequireStepUp } from "../../../shared/stepUp/StepUpProvider";
import { RegistrationProgress } from "../../registration";
import { AccountNameStatus } from "../components/AccountNameStatus";
import { BankPickerSheet } from "../components/BankPickerSheet";
import { usePayoutIntegrityWarning } from "../components/PayoutIntegrityWarning";
import { useAccountResolution } from "../hooks/useAccountResolution";
import { useBanks } from "../hooks/useBanks";
import { useSavePayoutAccount } from "../hooks/useSavePayoutAccount";
import { useVerifiedIdentity } from "../hooks/useVerifiedIdentity";
import {
  type PayoutFormValues,
  type PayoutSchedule,
  SCHEDULE_NOTES,
  SCHEDULE_OPTIONS,
  payoutFormSchema,
} from "../model/payoutForm";
import { analytics } from "../../../shared/analytics/analytics";
import { announceFirstInvalidField } from "../../../shared/forms/announceFirstInvalidField";

const ACCOUNT_NUMBER_DISPLAY_LENGTH = "0123 4548 21".length;

/**
 * The account rent settles to. It can only be saved when the bank's account
 * name matches the verified legal name. The first set-up needs no step-up;
 * replacing an account asks for the app PIN and retries once.
 */
export function PayoutSetupScreen() {
  // The account number is on this screen (SYSTEM_DESIGN section 13).
  usePreventScreenCapture("payout-setup");
  const navigation = useLandlordNavigation();
  const isOffline = useWritesDisabledOffline();
  const banksQuery = useBanks();
  const { legalName, method } = useVerifiedIdentity();
  const savePayoutAccount = useSavePayoutAccount();
  const requireStepUp = useRequireStepUp();
  const [isBankSheetOpen, setIsBankSheetOpen] = useState(false);
  const [saveError, setSaveError] = useState<AppError | null>(null);

  const { control, handleSubmit, formState, getValues } =
    useForm<PayoutFormValues>({
      resolver: zodResolver(payoutFormSchema),
      mode: "onChange",
      defaultValues: {
        bankCode: "",
        accountNumber: "",
        schedule: "NEXT_DAY",
        useForAll: true,
      },
    });
  const bankCode = useWatch({ control, name: "bankCode" });
  const enteredAccountNumber = useWatch({ control, name: "accountNumber" });
  const schedule = useWatch({ control, name: "schedule" });

  const banks = banksQuery.data ?? [];
  const selectedBank = banks.find((bank) => bank.code === bankCode);
  const { resolution, retry, markMismatch } = useAccountResolution({
    bankCode,
    accountNumber: parseNuban(enteredAccountNumber),
  });

  const isIdentifiedByBvn = method === "BVN";
  const isSaving = savePayoutAccount.isPending;
  // A rooted or jailbroken phone is warned before the account is saved.
  const { warnThen, warningSheet } = usePayoutIntegrityWarning();

  function save(stepUpToken?: string) {
    const formValues = getValues();
    const accountNumber = parseNuban(formValues.accountNumber);
    if (accountNumber === null) {
      return;
    }
    setSaveError(null);
    savePayoutAccount.mutate(
      {
        account: {
          bankCode: formValues.bankCode,
          accountNumber,
          schedule: formValues.schedule,
          useForAll: formValues.useForAll,
        },
        stepUpToken,
      },
      {
        onSuccess({ account }) {
          analytics.track("lnd_payout_saved", {
            schedule: account.schedule,
            use_for_all: formValues.useForAll,
          });
          navigation.replace("PayoutSaved", {
            bankName: account.bankName,
            lastFourDigits: account.last4,
            accountName: account.accountName,
            schedule: account.schedule,
          });
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "STEP_UP_REQUIRED" && stepUpToken === undefined) {
            // An account exists already: confirm with the PIN, retry once.
            void requireStepUp("PAYOUT_ACCOUNT").then((newStepUpToken) => {
              if (newStepUpToken !== null) {
                save(newStepUpToken);
              }
            });
            return;
          }
          if (error.code === "KYC_REQUIRED") {
            navigation.navigate("Kyc");
            return;
          }
          if (error.code === "ACCOUNT_NAME_MISMATCH") {
            markMismatch(
              error.textDetail("accountName") ??
                (resolution.kind === "match" ? resolution.accountName : ""),
              error.textDetail("expectedName"),
            );
            return;
          }
          setSaveError(error);
        },
      },
    );
  }

  const submit = handleSubmit(() => save(), announceFirstInvalidField);

  return (
    <Screen
      footer={
        <View style={styles.footer}>
          <OfflineWriteNotice />
          <Button
            label={copy.s109.save}
            disabled={
              !formState.isValid || resolution.kind !== "match" || isOffline
            }
            isLoading={isSaving}
            onPress={() => warnThen(() => void submit())}
          />
        </View>
      }
    >
      <HeaderBar
        title={copy.s109.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.canGoBack() ? navigation.goBack : undefined}
      />
      <View style={styles.content}>
        <AppText tone="secondary">{copy.s109.intro}</AppText>
        <RegistrationProgress
          step={3}
          totalSteps={3}
          accessibilityLabel={copy.s109.progressLabel}
        />
        <Banner tone="allow" icon="bank">
          {isIdentifiedByBvn
            ? copy.s109.bannerBvn
            : copy.s109.bannerVerifiedName}
          {legalName ? (
            <>
              {": "}
              <AppText variant="bodySmall" weight="bold" tone="allow">
                {legalName}
              </AppText>
            </>
          ) : null}
          {"."}
        </Banner>
        <Controller
          control={control}
          name="bankCode"
          render={({ field }) => (
            <>
              <PickerField
                label={copy.s109.bankLabel}
                isRequired
                value={selectedBank?.name}
                placeholder={copy.s109.bankPlaceholder}
                detail={
                  banks.length > 0
                    ? copy.s109.bankDetail(banks.length)
                    : undefined
                }
                isDisabled={isSaving}
                onPress={() => setIsBankSheetOpen(true)}
              />
              <BankPickerSheet
                isOpen={isBankSheetOpen}
                onClose={() => setIsBankSheetOpen(false)}
                banks={banks}
                isLoading={banksQuery.isPending && banksQuery.isFetching}
                hasLoadFailed={banksQuery.isError}
                onRetryPress={() => void banksQuery.refetch()}
                selectedBankCode={field.value}
                onSelect={(bank) => field.onChange(bank.code)}
              />
            </>
          )}
        />
        <View style={styles.accountBlock}>
          <Controller
            control={control}
            name="accountNumber"
            render={({ field }) => (
              <TextField
                label={copy.s109.accountNumberLabel}
                isRequired
                value={field.value}
                onChangeText={(enteredText) =>
                  field.onChange(formatNubanInput(enteredText))
                }
                onBlur={field.onBlur}
                ref={field.ref}
                editable={!isSaving}
                keyboardType="number-pad"
                maxLength={ACCOUNT_NUMBER_DISPLAY_LENGTH}
                autoComplete="off"
                helperText={copy.s109.accountNumberHint}
                isInvalid={
                  resolution.kind === "mismatch" ||
                  resolution.kind === "notFound"
                }
              />
            )}
          />
          <AccountNameStatus
            resolution={resolution}
            legalName={legalName}
            matchLabel={
              isIdentifiedByBvn
                ? copy.s109.matchesBvn
                : copy.s109.matchesVerifiedName
            }
            onRetryPress={retry}
          />
        </View>
        <View style={styles.schedule}>
          <AppText variant="label" weight="semiBold" tone="label">
            {copy.s109.scheduleLabel}
            <AppText variant="label" tone="deny">
              {" *"}
            </AppText>
          </AppText>
          <Controller
            control={control}
            name="schedule"
            render={({ field }) => (
              <SegmentedControl<PayoutSchedule>
                accessibilityLabel={copy.s109.scheduleLabel}
                options={SCHEDULE_OPTIONS}
                value={field.value}
                isDisabled={isSaving}
                onChangeValue={field.onChange}
              />
            )}
          />
          <AppText
            variant="bodySmall"
            tone="secondary"
            accessibilityLiveRegion="polite"
          >
            {SCHEDULE_NOTES[schedule]}
          </AppText>
        </View>
        <Card>
          <Controller
            control={control}
            name="useForAll"
            render={({ field }) => (
              <ToggleRow
                title={copy.s109.useForAllTitle}
                detail={copy.s109.useForAllDetail}
                isOn={field.value}
                onChangeOn={field.onChange}
                isDisabled={isSaving}
              />
            )}
          />
        </Card>
        {saveError ? (
          <Banner
            tone="deny"
            announce="alert"
            message={generalErrorMessage(saveError)}
          />
        ) : null}
      </View>
      {warningSheet}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingTop: 8, paddingBottom: 16 },
  accountBlock: { gap: 10 },
  schedule: { gap: 8 },
  footer: { gap: 8 },
});
