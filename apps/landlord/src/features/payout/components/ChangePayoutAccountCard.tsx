import type { Schema } from "@gatepass/api-client";
import { formatNubanInput, parseNuban } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  Icon,
  PickerField,
  TextField,
  TextLink,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { StyleSheet, View } from "react-native";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import {
  OfflineWriteNotice,
  useWritesDisabledOffline,
} from "../../../shared/states/OfflineWriteNotice";
import { useUnsavedChangesPrompt } from "../../../shared/states/useUnsavedChangesPrompt";
import { useRequireStepUp } from "../../../shared/stepUp/StepUpProvider";
import { useAccountResolution } from "../hooks/useAccountResolution";
import { useBanks } from "../hooks/useBanks";
import { useSavePayoutAccount } from "../hooks/useSavePayoutAccount";
import {
  type ChangePayoutFormValues,
  changePayoutFormSchema,
} from "../model/changePayoutForm";
import type { PayoutSchedule } from "../model/payoutForm";
import { AccountNameStatus } from "./AccountNameStatus";
import { BankPickerSheet } from "./BankPickerSheet";
import { ScreenCaptureBlock } from "./ScreenCaptureBlock";
import { analytics } from "../../../shared/analytics/analytics";

const ACCOUNT_NUMBER_DISPLAY_LENGTH = "0123 4548 21".length;

interface ChangePayoutAccountCardProps {
  /** The schedule of the current account: a change keeps it. */
  schedule: PayoutSchedule;
  /**
   * The current account's choice "use for every property": a change keeps
   * it. `undefined` when the platform did not send it (one account for
   * every property, the set-up default).
   */
  useForAll: boolean | undefined;
  /**
   * Tenants who are told about the change (`tenantsToNotify` of
   * `GET /landlord/payout-account`); `undefined` when it was not sent.
   */
  tenantCount: number | undefined;
  /** Upper-case verified name, when it is known. */
  legalName: string | null;
  /** "{NAME} · matches your BVN" for the green strip. */
  matchStrip: (accountName: string) => string;
  /** "matches your BVN", for the states the strip does not cover. */
  matchLabel: string;
  onCancelPress: () => void;
  onChanged: (saveResult: Schema<"LandlordSetPayoutAccountResponse">) => void;
}

/**
 * The green-bordered "New account" card of 133 (edit state): bank, account
 * number and the live name check. "Confirm with app PIN" is enabled only
 * on a name match; it asks for the PIN, then replaces the account. An
 * expired step-up re-opens the PIN sheet once. Screenshots are blocked
 * while the card is open.
 */
export function ChangePayoutAccountCard({
  schedule,
  useForAll,
  tenantCount,
  legalName,
  matchStrip,
  matchLabel,
  onCancelPress,
  onChanged,
}: ChangePayoutAccountCardProps) {
  const theme = useTheme();
  const showToast = useToast();
  const banksQuery = useBanks();
  const savePayoutAccount = useSavePayoutAccount();
  const requireStepUp = useRequireStepUp();
  const isOffline = useWritesDisabledOffline();
  const [isBankSheetOpen, setIsBankSheetOpen] = useState(false);
  const [isAskingForPin, setIsAskingForPin] = useState(false);

  const { control, formState, getValues } = useForm<ChangePayoutFormValues>({
    resolver: zodResolver(changePayoutFormSchema),
    mode: "onChange",
    defaultValues: { bankCode: "", accountNumber: "" },
  });
  const bankCode = useWatch({ control, name: "bankCode" });
  const enteredAccountNumber = useWatch({ control, name: "accountNumber" });
  const { unsavedChangesPrompt, allowLeaving } = useUnsavedChangesPrompt(
    formState.isDirty,
  );

  const banks = banksQuery.data ?? [];
  const selectedBank = banks.find((bank) => bank.code === bankCode);
  const { resolution, retry, markMismatch } = useAccountResolution({
    bankCode,
    accountNumber: parseNuban(enteredAccountNumber),
  });
  const isBusy = isAskingForPin || savePayoutAccount.isPending;

  async function askForPin(): Promise<string | null> {
    setIsAskingForPin(true);
    try {
      return await requireStepUp("PAYOUT_ACCOUNT");
    } finally {
      setIsAskingForPin(false);
    }
  }

  function save(stepUpToken: string, mayAskAgain: boolean) {
    const formValues = getValues();
    const accountNumber = parseNuban(formValues.accountNumber);
    if (accountNumber === null) {
      return;
    }
    savePayoutAccount.mutate(
      {
        account: {
          bankCode: formValues.bankCode,
          accountNumber,
          schedule,
          // A change keeps the choice the current account was saved with.
          useForAll: useForAll ?? true,
        },
        stepUpToken,
      },
      {
        onSuccess(saveResult) {
          analytics.track("lnd_payout_changed");
          allowLeaving();
          onChanged(saveResult);
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "STEP_UP_REQUIRED" && mayAskAgain) {
            // The token expired on the way: ask for the PIN once more.
            void askForPin().then((newStepUpToken) => {
              if (newStepUpToken !== null) {
                save(newStepUpToken, false);
              }
            });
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
          showToast(
            error.isNetworkError
              ? copy.states.offlineWrite
              : generalErrorMessage(error),
          );
        },
      },
    );
  }

  async function confirmWithPin() {
    analytics.track("lnd_payout_change_started");
    const stepUpToken = await askForPin();
    analytics.track("lnd_payout_change_pin_result", {
      ok: stepUpToken !== null,
    });
    if (stepUpToken !== null) {
      save(stepUpToken, true);
    }
  }

  return (
    <Card
      style={[
        styles.card,
        { borderColor: theme.colors.accent, borderWidth: 1.5 },
      ]}
    >
      <ScreenCaptureBlock />
      <AppText variant="headerTitle">{copy.s133.newAccount}</AppText>
      <Controller
        control={control}
        name="bankCode"
        render={({ field }) => (
          <>
            <PickerField
              label={copy.s133.bankLabel}
              value={selectedBank?.name}
              placeholder={copy.s133.bankPlaceholder}
              isDisabled={isBusy}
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
      <Controller
        control={control}
        name="accountNumber"
        render={({ field }) => (
          <TextField
            label={copy.s133.accountNumberLabel}
            value={field.value}
            onChangeText={(enteredText) =>
              field.onChange(formatNubanInput(enteredText))
            }
            onBlur={field.onBlur}
            ref={field.ref}
            editable={!isBusy}
            keyboardType="number-pad"
            maxLength={ACCOUNT_NUMBER_DISPLAY_LENGTH}
            autoComplete="off"
            isInvalid={
              resolution.kind === "mismatch" || resolution.kind === "notFound"
            }
          />
        )}
      />
      {resolution.kind === "match" ? (
        <Banner tone="allow" message={matchStrip(resolution.accountName)} />
      ) : (
        <AccountNameStatus
          resolution={resolution}
          legalName={legalName}
          matchLabel={matchLabel}
          onRetryPress={retry}
        />
      )}
      <Banner tone="check">
        <AppText variant="bodySmall" weight="bold" tone="check">
          {copy.s133.safetyLead}
        </AppText>
        {tenantCount === undefined || tenantCount === 0
          ? copy.s133.safetyBodyNoCount
          : copy.s133.safetyBody(tenantCount)}
      </Banner>
      <View style={styles.actions}>
        <OfflineWriteNotice />
        <Button
          label={copy.s133.confirmWithPin}
          leadingIcon={
            <Icon
              name="lock"
              size={theme.sizes.iconSmall}
              color={theme.colors.actionText}
            />
          }
          disabled={
            isOffline || !formState.isValid || resolution.kind !== "match"
          }
          isLoading={isBusy}
          onPress={() => void confirmWithPin()}
        />
        <TextLink
          label={copy.s133.cancel}
          align="center"
          disabled={isBusy}
          onPress={onCancelPress}
        />
      </View>
      {unsavedChangesPrompt}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  actions: { gap: 10 },
});
