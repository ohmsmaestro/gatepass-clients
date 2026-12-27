// 133 · Payout account (Payout.dc.html)
import type { Schema } from "@gatepass/api-client";
import {
  AppText,
  Banner,
  Button,
  Card,
  HeaderBar,
  Icon,
  ListCard,
  ListRow,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
  StatusPill,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordNavigation } from "../../../navigation/types";
import { EmailCopyOption } from "../../../shared/exports/EmailCopyOption";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import { useWritesDisabledOffline } from "../../../shared/states/OfflineWriteNotice";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { useResidentApp } from "../../auth";
import { TabScreenFrame } from "../../portfolio";
import { ChangePayoutAccountCard } from "../components/ChangePayoutAccountCard";
import { IconTile } from "../components/IconTile";
import { PayoutAccountCard } from "../components/PayoutAccountCard";
import { usePayoutIntegrityWarning } from "../components/PayoutIntegrityWarning";
import { StatementButtons } from "../components/StatementButtons";
import {
  useEstateConsole,
  useHasResidentMembership,
} from "../hooks/useEstateConsole";
import {
  usePayoutAccountSummary,
  useSettlements,
} from "../hooks/usePayoutQueries";
import { useStatementDownload } from "../hooks/useStatementDownload";
import { useVerifiedIdentity } from "../hooks/useVerifiedIdentity";
import {
  KYC_STATUS_TONES,
  activeHold,
  caretakerAccessRow,
  holdBannerText,
  identityWording,
  ownershipProofRow,
  paidOutThisMonthText,
  pendingText,
} from "../model/payoutOverview";
import { currentMonth } from "../model/settlements";

/**
 * The bank account rent settles to, on the Account tab. Idle: the account,
 * verification and statements. "Change payout account" swaps the button
 * for the "New account" card, which asks for the app PIN and leaves to 134
 * with the save response. While the account is on hold the amber banner
 * shows and the change button is disabled. Leaves to 135 (Settlements),
 * 138 (Caretaker access), 109 (no account yet) and back to the account
 * screen. Only the landlord reaches it (`payout.manage`).
 */
export function PayoutAccountScreen() {
  const theme = useTheme();
  const navigation = useLandlordNavigation();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openAccount);
  const showToast = useToast();
  const isOffline = useWritesDisabledOffline();
  const month = currentMonth();
  const payoutAccountQuery = usePayoutAccountSummary();
  const settlementsQuery = useSettlements(month);
  const { legalName, method } = useVerifiedIdentity();
  const statementDownload = useStatementDownload("LANDLORD_STATEMENT");
  const residentApp = useResidentApp();
  const hasResidentMembership = useHasResidentMembership();
  const estateConsole = useEstateConsole();
  const [isEditing, setIsEditing] = useState(false);
  // A rooted or jailbroken phone is warned before the change form opens
  // (the set-up form, 109, warns on "Save").
  const { warnThen, warningSheet } = usePayoutIntegrityWarning();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const wording = identityWording(method);

  function refresh() {
    setIsRefreshing(true);
    void Promise.all([
      payoutAccountQuery.refetch(),
      settlementsQuery.refetch(),
    ]).finally(() => setIsRefreshing(false));
  }

  function showChanged({
    account,
    hold,
  }: Schema<"LandlordSetPayoutAccountResponse">) {
    setIsEditing(false);
    navigation.navigate("PayoutChanged", {
      bankName: account.bankName,
      lastFourDigits: account.last4,
      accountName: account.accountName,
      payoutsResumeAt: hold?.until,
    });
  }

  async function openEstateConsole() {
    const wasOpened = await estateConsole.open();
    if (!wasOpened) {
      showToast(copy.s133.consoleNotOpened);
    }
  }

  const header = (
    <HeaderBar
      title={copy.s133.title}
      backAccessibilityLabel={copy.common.back}
      onBackPress={goBack}
    />
  );

  const payoutAccountSummary = payoutAccountQuery.data;
  if (payoutAccountSummary === undefined) {
    return (
      <TabScreenFrame header={header}>
        {payoutAccountQuery.isError ? (
          <LoadFailedState
            error={payoutAccountQuery.error}
            onRetryPress={() => void payoutAccountQuery.refetch()}
            isRetrying={payoutAccountQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.s133.loading}>
            <SkeletonBlock height={72} shape="card" />
            <SkeletonHero height={190} />
            <SkeletonBlock height={48} shape="card" />
            <SkeletonListCard rowCount={3} />
          </SkeletonGroup>
        )}
      </TabScreenFrame>
    );
  }

  const { account, verification, caretakers } = payoutAccountSummary;
  const hold = activeHold(payoutAccountSummary);
  const ownershipProof = ownershipProofRow(verification.ownershipProofs);
  const caretakerAccess = caretakerAccessRow(caretakers);
  const paidOutText = paidOutThisMonthText(settlementsQuery.data);

  return (
    <TabScreenFrame
      header={header}
      onRefresh={refresh}
      isRefreshing={isRefreshing}
    >
      <StaleDataBanner
        error={payoutAccountQuery.error}
        dataUpdatedAt={payoutAccountQuery.dataUpdatedAt}
        onRetryPress={() => void payoutAccountQuery.refetch()}
      />
      <ListCard>
        <ListRow
          leading={<IconTile icon="bank" />}
          title={copy.s133.settlements}
          subtitle={paidOutText}
          trailing={
            <Icon
              name="chevronRight"
              size={theme.sizes.iconSmall}
              color={theme.colors.textPlaceholder}
            />
          }
          onPress={() => destinations.openSettlements()}
        />
      </ListCard>

      {account && hold ? (
        <Banner tone="check" message={holdBannerText(account, hold)} />
      ) : null}

      {account ? (
        <PayoutAccountCard
          account={account}
          nameMatchLabel={wording.cardPill}
          pendingText={pendingText(settlementsQuery.data)}
        />
      ) : (
        <Card style={styles.addAccount}>
          <IconTile icon="bank" />
          <AppText variant="bodySmall" tone="secondary">
            {copy.s133.addAccountBody}
          </AppText>
          <Button
            label={copy.s133.addAccount}
            dimension="medium"
            onPress={destinations.openPayoutSetup}
          />
        </Card>
      )}

      {account && isEditing ? (
        <ChangePayoutAccountCard
          schedule={account.schedule}
          useForAll={account.useForAll}
          tenantCount={payoutAccountSummary.tenantsToNotify}
          legalName={legalName}
          matchStrip={wording.matchStrip}
          matchLabel={wording.matchLabel}
          onCancelPress={() => setIsEditing(false)}
          onChanged={showChanged}
        />
      ) : null}
      {account && !isEditing ? (
        <View style={styles.changeBlock}>
          <Button
            label={copy.s133.changeAccount}
            variant="secondary"
            leadingIcon={
              <Icon
                name="pencil"
                size={theme.sizes.iconSmall}
                color={theme.colors.textPrimary}
              />
            }
            disabled={hold !== null}
            onPress={() => warnThen(() => setIsEditing(true))}
          />
          {hold ? (
            <AppText variant="meta" tone="secondary" align="center">
              {copy.s133.changeAfterHold}
            </AppText>
          ) : null}
        </View>
      ) : null}

      <View style={styles.section}>
        <AppText variant="eyebrow" tone="secondary">
          {copy.s133.verification}
        </AppText>
        <ListCard>
          <ListRow
            leading={<IconTile icon="shieldCheck" />}
            title={wording.rowLabel}
            trailing={
              <StatusPill
                tone={KYC_STATUS_TONES[verification.kyc]}
                label={copy.s133.kycStatus[verification.kyc]}
              />
            }
          />
          {ownershipProof ? (
            <ListRow
              leading={<IconTile icon="document" />}
              title={copy.s133.proofOfOwnership}
              trailing={
                <StatusPill
                  tone={ownershipProof.tone}
                  label={ownershipProof.label}
                />
              }
            />
          ) : null}
          {caretakerAccess ? (
            <ListRow
              leading={<IconTile icon="people" tone="check" />}
              title={copy.s133.caretakerAccess}
              subtitle={caretakerAccess.detail}
              trailing={
                <StatusPill tone="check" label={caretakerAccess.countLabel} />
              }
              accessibilityLabel={`${copy.s133.caretakerAccess}, ${caretakerAccess.detail}, ${caretakerAccess.countLabel}`}
              onPress={destinations.openCaretakers}
            />
          ) : null}
        </ListCard>
      </View>

      <View style={styles.section}>
        <AppText variant="eyebrow" tone="secondary">
          {copy.s133.statements}
        </AppText>
        <StatementButtons
          preparingFormat={statementDownload.preparingFormat}
          isDisabled={isOffline}
          onFormatPress={(format) =>
            void statementDownload.download(month, format)
          }
        />
        <EmailCopyOption
          isChecked={statementDownload.wantsEmailCopy}
          onChangeChecked={statementDownload.setWantsEmailCopy}
          isDisabled={statementDownload.preparingFormat !== null}
        />
      </View>

      {hasResidentMembership || estateConsole.isEstateTeamMember ? (
        <View style={styles.section}>
          <View style={styles.shortcuts}>
            {hasResidentMembership ? (
              <Button
                label={copy.s133.tenantApp}
                variant="secondary"
                dimension="medium"
                leadingIcon={
                  <Icon
                    name="home"
                    size={theme.sizes.iconSmall}
                    color={theme.colors.textPrimary}
                  />
                }
                onPress={() => void residentApp.open()}
                style={styles.shortcut}
              />
            ) : null}
            {estateConsole.isEstateTeamMember ? (
              <Button
                label={copy.s133.estateConsole}
                variant="secondary"
                dimension="medium"
                accessibilityRole="link"
                leadingIcon={
                  <Icon
                    name="gate"
                    size={theme.sizes.iconSmall}
                    color={theme.colors.textPrimary}
                  />
                }
                onPress={() => void openEstateConsole()}
                style={styles.shortcut}
              />
            ) : null}
          </View>
          {residentApp.isMissing ? (
            <AppText
              variant="meta"
              tone="secondary"
              accessibilityLiveRegion="polite"
            >
              {copy.s133.tenantAppMissing}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {warningSheet}
    </TabScreenFrame>
  );
}

const styles = StyleSheet.create({
  addAccount: { gap: 12 },
  changeBlock: { gap: 8 },
  section: { gap: 10 },
  shortcuts: { flexDirection: "row", gap: 12 },
  shortcut: { flex: 1 },
});
