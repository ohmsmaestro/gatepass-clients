// 62 · Delete account (DeleteAccount.dc.html)
import { formatNaira } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  ChipGroup,
  type ChipOption,
  Icon,
  ListCard,
  ListRow,
  HeaderBar,
  Screen,
  SectionHeading,
  TextField,
  useTheme,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { isStepUpCancelled } from "../../../lib/stepUp";
import { usePasses } from "../../passes/shared";
import type { DeletionReason } from "../api/privacyApi";
import { useDeleteAccount, useWallet } from "../hooks/useAccountDeletion";
import {
  DELETE_CONFIRMATION_WORD,
  type DeletionBlocker,
  UNSTATED_DELETION_REASON,
  deletionBlockersOf,
} from "../model/deletion";
import { useRefundAccountStore } from "../state/refundAccount";

/** No chip chosen: the reason is optional. */
const NO_REASON = "";
type ReasonChoice = DeletionReason | typeof NO_REASON;

const REASON_OPTIONS: readonly ChipOption<ReasonChoice>[] = (
  [
    "MOVED_OUT",
    "TOO_MANY_NOTIFICATIONS",
    "LANDLORD_NOT_ON_IT",
    "PRIVACY",
    "OTHER",
  ] as const
).map((reason) => ({
  value: reason,
  label: copy.privacy.deleteAccount.reasons[reason],
}));

const ACCOUNT_LAST_DIGITS = 4;

/**
 * What deleting the account does, an optional reason, and the word DELETE
 * typed exactly. A wallet balance needs a refund account first. "Delete my
 * account" asks for the app PIN, then sends the request; what blocks it is
 * listed in a red card. On success the phone is wiped and 63 follows
 * (TEN-207).
 */
export function DeleteAccount() {
  const navigation = useTenantNavigation();
  const theme = useTheme();
  const isOnline = useIsOnline();
  const tenantContext = useTenantContext();
  const activePassesQuery = usePasses("ACTIVE");
  const walletQuery = useWallet();
  const deleteAccount = useDeleteAccount();
  const refundAccount = useRefundAccountStore((store) => store.refundAccount);

  const [reason, setReason] = useState<ReasonChoice>(NO_REASON);
  const [confirmText, setConfirmText] = useState("");
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockers, setBlockers] = useState<DeletionBlocker[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activePassCount = activePassesQuery.data?.pages[0]?.summary.active;
  const balanceKobo = walletQuery.data?.balanceKobo;
  const needsRefundAccount = balanceKobo !== undefined && balanceKobo > 0;
  const refundAccountLabel =
    refundAccount === null
      ? null
      : copy.privacy.refundAccount.accountLabel(
          refundAccount.bankName,
          refundAccount.accountNumber.slice(-ACCOUNT_LAST_DIGITS),
        );
  const canSubmit =
    confirmText === DELETE_CONFIRMATION_WORD &&
    (!needsRefundAccount || refundAccount !== null) &&
    isOnline;

  function submit() {
    setIsBlocked(false);
    setBlockers([]);
    setErrorMessage(null);
    deleteAccount.mutate(
      {
        request: {
          confirmText: DELETE_CONFIRMATION_WORD,
          reason: reason === NO_REASON ? UNSTATED_DELETION_REASON : reason,
          ...(needsRefundAccount && refundAccount !== null
            ? {
                refundBankCode: refundAccount.bankCode,
                refundAccountNumber: refundAccount.accountNumber,
              }
            : {}),
        },
        refundAccountLabel: needsRefundAccount ? refundAccountLabel : null,
        stepUpTitle: copy.privacy.deleteAccount.stepUpTitle,
      },
      {
        onError(thrownValue) {
          if (isStepUpCancelled(thrownValue)) {
            return;
          }
          const appError = toAppError(thrownValue);
          if (appError.code === "DELETION_BLOCKED") {
            setIsBlocked(true);
            setBlockers(deletionBlockersOf(appError));
          } else if (appError.code === "REFUND_ACCOUNT_NAME_MISMATCH") {
            setErrorMessage(copy.privacy.deleteAccount.nameMismatch);
          } else {
            setErrorMessage(generalErrorMessage(appError));
          }
        },
      },
    );
  }

  const isMember = tenantContext?.role === "MEMBER";
  const warningBody = tenantContext
    ? isMember
      ? copy.privacy.deleteAccount.warningMember(tenantContext.unitLabel)
      : copy.privacy.deleteAccount.warningOwner(tenantContext.unitLabel)
    : copy.privacy.deleteAccount.warningOwnerNoHome;

  const walletValue =
    balanceKobo === undefined
      ? copy.privacy.deleteAccount.unknownValue
      : !needsRefundAccount
        ? formatNaira(balanceKobo)
        : refundAccountLabel === null
          ? copy.privacy.deleteAccount.walletRefundFirst(
              formatNaira(balanceKobo),
            )
          : copy.privacy.deleteAccount.walletRefundTo(
              formatNaira(balanceKobo),
              refundAccountLabel,
            );

  function valueText(value: string, tone: "primary" | "check" = "primary") {
    return (
      <AppText variant="bodySmall" weight="semiBold" tone={tone}>
        {value}
      </AppText>
    );
  }

  return (
    <Screen
      footer={
        <Button
          label={copy.privacy.deleteAccount.submit}
          variant="destructive"
          disabled={!canSubmit}
          isLoading={deleteAccount.isPending}
          onPress={submit}
        />
      }
    >
      <HeaderBar
        title={copy.privacy.deleteAccount.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={navigation.goBack}
      />
      <View style={styles.content}>
        <Banner tone="check">
          <AppText variant="bodySmall" weight="bold" tone="check">
            {copy.privacy.deleteAccount.warningLead}
          </AppText>
          {warningBody}
        </Banner>

        {isBlocked ? (
          <Banner tone="deny" announce="alert">
            <AppText variant="bodySmall" weight="bold" tone="deny">
              {copy.privacy.deleteAccount.blockedTitle}
            </AppText>
            {blockers.map((blocker) => `\n• ${blocker.message}`).join("")}
          </Banner>
        ) : null}

        <ListCard accessibilityLabel={copy.privacy.deleteAccount.impactLabel}>
          <ListRow
            title={copy.privacy.deleteAccount.activePassesLabel}
            trailing={valueText(
              activePassCount === undefined
                ? copy.privacy.deleteAccount.unknownValue
                : copy.privacy.deleteAccount.activePassesValue(activePassCount),
            )}
          />
          <ListRow
            title={copy.privacy.deleteAccount.walletLabel}
            subtitle={needsRefundAccount ? walletValue : undefined}
            trailing={
              needsRefundAccount ? (
                <Icon
                  name="chevronRight"
                  size={theme.sizes.iconSmall}
                  color={theme.colors.textPlaceholder}
                />
              ) : (
                valueText(walletValue)
              )
            }
            onPress={
              needsRefundAccount
                ? () => navigation.navigate("RefundAccount")
                : undefined
            }
            accessibilityLabel={
              needsRefundAccount
                ? copy.privacy.deleteAccount.walletOpenLabel(
                    formatNaira(balanceKobo),
                  )
                : undefined
            }
          />
          <ListRow
            title={copy.privacy.deleteAccount.receiptsLabel}
            trailing={valueText(copy.privacy.deleteAccount.receiptsValue)}
          />
          <ListRow
            title={copy.privacy.deleteAccount.tenancyRecordLabel}
            trailing={valueText(copy.privacy.deleteAccount.tenancyRecordValue)}
          />
        </ListCard>

        {needsRefundAccount && refundAccount === null ? (
          <Banner
            tone="check"
            variant="row"
            message={copy.privacy.deleteAccount.refundNeeded}
          />
        ) : null}

        <View style={styles.section}>
          <SectionHeading title={copy.privacy.deleteAccount.reasonHeading} />
          <ChipGroup
            accessibilityLabel={copy.privacy.deleteAccount.reasonGroupLabel}
            options={REASON_OPTIONS}
            value={reason}
            // Tapping the chosen chip clears it.
            onChangeValue={(chosenReason) =>
              setReason(chosenReason === reason ? NO_REASON : chosenReason)
            }
            isDisabled={deleteAccount.isPending}
          />
        </View>

        <TextField
          label={copy.privacy.deleteAccount.confirmLabel}
          value={confirmText}
          onChangeText={setConfirmText}
          autoCapitalize="characters"
          autoCorrect={false}
          editable={!deleteAccount.isPending}
        />

        {!isOnline ? (
          <Banner tone="check" variant="row" message={copy.common.offline} />
        ) : null}
        {errorMessage !== null ? (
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
  content: { gap: 18, paddingBottom: 16 },
  section: { gap: 10 },
});
