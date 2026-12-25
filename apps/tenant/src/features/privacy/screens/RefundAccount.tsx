// Not designed (G-16) · Refund account
import { formatNaira, formatNubanInput, parseNuban } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Footnote,
  HeaderBar,
  PickerField,
  Screen,
  TextField,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import type { Bank } from "../api/privacyApi";
import { BankPickerSheet } from "../components/BankPickerSheet";
import {
  useBanks,
  useResolveRefundAccount,
  useWallet,
} from "../hooks/useAccountDeletion";
import { useRefundAccountStore } from "../state/refundAccount";

/** Formatted length of a full account number: `0123 4548 21`. */
const FORMATTED_NUBAN_LENGTH = 12;

function refundAccountErrorMessage(thrownValue: unknown): string {
  const appError = toAppError(thrownValue);
  if (appError.code === "ACCOUNT_NOT_FOUND") {
    return copy.privacy.refundAccount.accountNotFound;
  }
  if (appError.code === "PAYMENTS_PROVIDER_UNAVAILABLE") {
    return copy.privacy.refundAccount.providerUnavailable;
  }
  if (
    appError.code === "REFUND_ACCOUNT_NAME_MISMATCH" ||
    appError.code === "ACCOUNT_NAME_MISMATCH"
  ) {
    return copy.privacy.refundAccount.nameMismatch;
  }
  return generalErrorMessage(appError);
}

/**
 * Where the wallet balance goes before the account is deleted: a bank and
 * a 10-digit account number. "Save" checks the name on the account with
 * the platform; an account in another name is refused. The saved account
 * is read by 62 · Delete account (DeleteAccount.dc.html).
 */
export function RefundAccount() {
  const navigation = useTenantNavigation();
  const isOnline = useIsOnline();
  const walletQuery = useWallet();
  const banksQuery = useBanks();
  const resolveAccount = useResolveRefundAccount();
  const savedAccount = useRefundAccountStore((store) => store.refundAccount);
  const saveRefundAccount = useRefundAccountStore((store) => store.save);

  const [selectedBank, setSelectedBank] = useState<Pick<
    Bank,
    "code" | "name"
  > | null>(
    savedAccount
      ? { code: savedAccount.bankCode, name: savedAccount.bankName }
      : null,
  );
  const [accountNumberText, setAccountNumberText] = useState(
    savedAccount ? formatNubanInput(savedAccount.accountNumber) : "",
  );
  const [isBankSheetOpen, setIsBankSheetOpen] = useState(false);
  const [hasLeftAccountNumber, setHasLeftAccountNumber] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const accountNumber = parseNuban(accountNumberText);
  const balanceKobo = walletQuery.data?.balanceKobo;

  function save() {
    if (selectedBank === null || accountNumber === null) {
      return;
    }
    setErrorMessage(null);
    resolveAccount.mutate(
      { bankCode: selectedBank.code, accountNumber },
      {
        onSuccess(resolution) {
          if (resolution.nameMatch !== "MATCH") {
            setErrorMessage(copy.privacy.refundAccount.nameMismatch);
            return;
          }
          saveRefundAccount({
            bankCode: selectedBank.code,
            bankName: selectedBank.name,
            accountNumber,
          });
          navigation.goBack();
        },
        onError(thrownValue) {
          setErrorMessage(refundAccountErrorMessage(thrownValue));
        },
      },
    );
  }

  return (
    <Screen
      footer={
        <Button
          label={copy.privacy.refundAccount.save}
          disabled={selectedBank === null || accountNumber === null || !isOnline}
          isLoading={resolveAccount.isPending}
          onPress={save}
        />
      }
    >
      <HeaderBar
        title={copy.privacy.refundAccount.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <AppText variant="heading">
          {balanceKobo !== undefined && balanceKobo > 0
            ? copy.privacy.refundAccount.heading(formatNaira(balanceKobo))
            : copy.privacy.refundAccount.headingNoAmount}
        </AppText>
        {!isOnline ? (
          <Banner tone="check" message={copy.common.offline} />
        ) : null}
        <PickerField
          label={copy.privacy.refundAccount.bankLabel}
          value={selectedBank?.name}
          placeholder={copy.privacy.refundAccount.bankPlaceholder}
          isDisabled={resolveAccount.isPending}
          onPress={() => setIsBankSheetOpen(true)}
        />
        <TextField
          label={copy.privacy.refundAccount.accountNumberLabel}
          value={accountNumberText}
          onChangeText={(enteredText) => {
            setAccountNumberText(formatNubanInput(enteredText));
            setErrorMessage(null);
          }}
          onBlur={() => setHasLeftAccountNumber(true)}
          keyboardType="number-pad"
          maxLength={FORMATTED_NUBAN_LENGTH}
          editable={!resolveAccount.isPending}
          error={
            hasLeftAccountNumber &&
            accountNumberText.length > 0 &&
            accountNumber === null
              ? copy.privacy.refundAccount.accountNumberInvalid
              : undefined
          }
        />
        <Footnote icon="info">{copy.privacy.refundAccount.note}</Footnote>
        {errorMessage !== null ? (
          <Banner
            tone="deny"
            variant="row"
            announce="alert"
            message={errorMessage}
          />
        ) : null}
      </View>
      <BankPickerSheet
        isOpen={isBankSheetOpen}
        onClose={() => setIsBankSheetOpen(false)}
        banks={banksQuery.data ?? []}
        isLoading={banksQuery.isPending}
        hasLoadFailed={banksQuery.isError}
        onRetryPress={() => void banksQuery.refetch()}
        selectedBankCode={selectedBank?.code}
        onSelect={(bank) => {
          setSelectedBank(bank);
          setErrorMessage(null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: 16 },
});
