// 118 · Unit and tenant ledger (UnitDetail.dc.html)
import type { AppError, Schema } from "@gatepass/api-client";
import {
  firstNameOf,
  formatDate,
  formatDayAndMonth,
  formatMonthAndYear,
  formatNaira,
  formatRent,
  todayDayKey,
} from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  ConfirmSheet,
  EmptyState,
  Footnote,
  HeaderBar,
  Icon,
  IconButton,
  KeyValueCard,
  type KeyValueRow,
  ListCard,
  ListRow,
  MessageBubble,
  Screen,
  SectionHeading,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonHero,
  SkeletonKeyValueCard,
  SkeletonListCard,
  StatusPill,
  TextLink,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useCallback, useState } from "react";
import {
  Linking,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { useCan } from "../../../shared/access/can";
import { generalErrorMessage, toAppError } from "../../../shared/api/errors";
import { useSubmissionKey } from "../../../shared/api/submissionKey";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import { useWritesDisabledOffline } from "../../../shared/states/OfflineWriteNotice";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { useDashboard } from "../../dashboard";
import { useUnitDetail } from "../../portfolio";
import { OpenDisputeBanner } from "../components/OpenDisputeBanner";
import {
  OpenProposalBanner,
  type ProposalAnswer,
  ProposedTermsSheet,
} from "../components/OpenProposalCard";
import { PaymentHistoryCard } from "../components/PaymentHistoryCard";
import { RentStatusHero, VacantHero } from "../components/RentStatusHero";
import { ReviseDeductionsSheet } from "../components/ReviseDeductionsSheet";
import { TenancyEndingCard } from "../components/TenancyEndingCard";
import {
  TenancyHistorySheet,
  type UnitMenuItem,
  UnitMoreSheet,
} from "../components/UnitMoreSheet";
import { UnitTenantCard } from "../components/UnitTenantCard";
import { useParentProposal } from "../hooks/useRememberedProposals";
import {
  useAnswerProposal,
  useReviseDeductions,
  useSendUnitReminder,
  useWithdrawTenancyEnd,
} from "../hooks/useTenancyMutations";
import { useTenancy } from "../hooks/useTenancyQueries";
import { canReviseDeductions } from "../model/endTenancyForm";
import {
  openProposalKind,
  rentHeroState,
  unitDetailVariant,
  unitDisplayName,
  whatsAppNumber,
} from "../model/unitDetail";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

/** Codes that mean the proposal on screen is no longer the open one. */
const PROPOSAL_GONE_CODES: ReadonlySet<string> = new Set([
  "PROPOSAL_NOT_OPEN",
  "PROPOSAL_EXPIRED",
]);

const ANSWER_TOASTS: Record<ProposalAnswer, string> = {
  accept: copy.s118.termsAccepted,
  decline: copy.s118.termsDeclined,
  withdraw: copy.s118.termsWithdrawn,
};

/**
 * One unit: its tenant, where the rent stands, the payments, the tenancy
 * and what can be done about it. An open payment dispute, open terms and
 * an ending tenancy each show a line at the top; the dispute opens 131, the
 * ending can be withdrawn or its deductions revised. A vacant unit offers "Invite a tenant",
 * or "Add details" while it has no terms. Money, tenancy actions, invites
 * and cash recording each need their own permission; what a caretaker may
 * not do is left out, and the tenancy is not requested without "sees the
 * ledger". Nothing about passes, visitors or the gate is requested here.
 */
export function UnitDetailScreen() {
  const theme = useTheme();
  const showToast = useToast();
  const route = useLandlordRoute<"UnitDetail">();
  const destinations = useLandlordDestinations();
  const { unitId } = route.params;

  const canSeeMoney = useCan("money.view");
  const canManageTenancy = useCan("tenancy.manage");
  const canInviteTenants = useCan("tenant.invite");
  const canRecordPayments = useCan("offapp.record");
  const canManageProperty = useCan("property.manage");
  const canManageReminders = useCan("reminders.manage");
  const canRespondToDisputes = useCan("dispute.respond");
  const isOffline = useWritesDisabledOffline();

  const unitQuery = useUnitDetail(unitId);
  const unit = unitQuery.data;
  const tenancyId = unit?.tenancy?.id ?? null;
  const tenancyQuery = useTenancy(tenancyId, canSeeMoney);
  const tenancy = tenancyQuery.data;
  const parentProposal = useParentProposal(tenancy?.openProposal);
  // The unit names its open dispute; the days left to answer are only on
  // the dashboard's "Needs you" item, read while a dispute is open.
  const openDisputeId = unit?.openDisputeId ?? null;
  const dashboardQuery = useDashboard(openDisputeId !== null);
  const disputeDaysLeft =
    openDisputeId === null
      ? null
      : (dashboardQuery.data?.needsYou.find(
          (needsYouItem) =>
            needsYouItem.type === "DISPUTE" &&
            needsYouItem.id === openDisputeId,
        )?.daysLeft ?? null);
  // A case the landlord answered with "I disagree" stays open with support
  // and is no longer on "Needs you": the banner must not ask for an answer.
  const isDisputeWithSupport =
    openDisputeId !== null &&
    dashboardQuery.isSuccess &&
    !dashboardQuery.data.needsYou.some(
      (needsYouItem) =>
        needsYouItem.type === "DISPUTE" && needsYouItem.id === openDisputeId,
    );

  const answerProposal = useAnswerProposal();
  const withdrawTenancyEnd = useWithdrawTenancyEnd();
  const sendUnitReminder = useSendUnitReminder();
  const reviseDeductions = useReviseDeductions();
  const { keyFor, renewKey } = useSubmissionKey();

  const [isMoreSheetOpen, setIsMoreSheetOpen] = useState(false);
  const [isHistorySheetOpen, setIsHistorySheetOpen] = useState(false);
  const [isProposalSheetOpen, setIsProposalSheetOpen] = useState(false);
  const [isWithdrawTermsOpen, setIsWithdrawTermsOpen] = useState(false);
  const [isKeepTenancyOpen, setIsKeepTenancyOpen] = useState(false);
  const [isReviseDeductionsOpen, setIsReviseDeductionsOpen] = useState(false);
  const [reviseError, setReviseError] = useState<AppError | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasSentReminder, setHasSentReminder] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [proposalError, setProposalError] = useState<string | null>(null);

  const propertyId = unit?.propertyId;
  const goBack = useBackWithFallback(
    useCallback(() => {
      if (propertyId) {
        destinations.openPropertyDetail({ propertyId });
      } else {
        destinations.openProperties();
      }
    }, [destinations, propertyId]),
  );

  const refetchUnit = unitQuery.refetch;
  const refetchTenancy = tenancyQuery.refetch;
  const isTenancyRequested = canSeeMoney && tenancyId !== null;
  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    await Promise.all([
      refetchUnit(),
      isTenancyRequested ? refetchTenancy() : Promise.resolve(),
    ]);
    setIsRefreshing(false);
  }, [refetchUnit, refetchTenancy, isTenancyRequested]);

  if (!unit) {
    return (
      <Screen edges={SCREEN_EDGES}>
        <HeaderBar
          backAccessibilityLabel={copy.common.back}
          onBackPress={goBack}
        />
        {unitQuery.isError ? (
          <LoadFailedState
            error={unitQuery.error}
            onRetryPress={() => void unitQuery.refetch()}
            isRetrying={unitQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.s118.loading}>
            <SkeletonBlock height={76} shape="card" />
            <SkeletonHero />
            <SkeletonListCard rowCount={3} />
            <SkeletonKeyValueCard rowCount={4} />
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const variant = unitDetailVariant(unit);
  const unitName = unitDisplayName(unit);
  const hasTenancyView = variant === "occupied" || variant === "ending";
  const tenantName = unit.tenant?.name ?? tenancy?.tenant.name ?? null;
  const tenantPhone = unit.tenant?.phone ?? tenancy?.tenant.phone ?? null;
  const tenantFirstName =
    tenantName === null ? copy.s118.theTenant : firstNameOf(tenantName);
  const propertyName = unit.propertyName ?? tenancy?.propertyName ?? undefined;
  const heroState = rentHeroState(unit);
  const proposal = canManageTenancy ? tenancy?.openProposal : undefined;
  const proposalKind = openProposalKind(proposal);
  const ending = tenancy?.end;
  const todayKey = todayDayKey();

  const callTenant = () => {
    if (tenantPhone === null) {
      return;
    }
    Linking.openURL(`tel:${tenantPhone}`).catch(() =>
      showToast(copy.s118.callFailed),
    );
  };
  const messageTenantOnWhatsApp = () => {
    if (tenantPhone === null) {
      return;
    }
    Linking.openURL(`https://wa.me/${whatsAppNumber(tenantPhone)}`).catch(() =>
      showToast(copy.s118.whatsAppFailed),
    );
  };

  const sendReminder = async () => {
    setActionError(null);
    const reminderRequest = { unitId };
    const send = () =>
      sendUnitReminder.mutateAsync({
        unitId,
        idempotencyKey: keyFor(reminderRequest),
      });
    try {
      try {
        await send();
      } catch (thrownValue) {
        if (toAppError(thrownValue).code !== "IDEMPOTENCY_KEY_REUSED") {
          throw thrownValue;
        }
        // The key belonged to an earlier reminder: one more try with a new one.
        renewKey();
        await send();
      }
      renewKey();
      setHasSentReminder(true);
      setIsMoreSheetOpen(false);
      showToast(copy.s118.reminderSentToast);
    } catch (thrownValue) {
      const reminderError = toAppError(thrownValue);
      setIsMoreSheetOpen(false);
      setActionError(reminderErrorMessage(reminderError));
    }
  };

  const answerOpenProposal = async (answer: ProposalAnswer) => {
    if (!proposal || tenancyId === null) {
      return;
    }
    setProposalError(null);
    setIsWithdrawTermsOpen(false);
    try {
      await answerProposal.mutateAsync({
        tenancyId,
        proposalId: proposal.id,
        answer,
      });
      setIsProposalSheetOpen(false);
      showToast(ANSWER_TOASTS[answer]);
    } catch (thrownValue) {
      const answerError = toAppError(thrownValue);
      if (PROPOSAL_GONE_CODES.has(answerError.code)) {
        // The hook refetches the tenancy; the card follows the new state.
        setIsProposalSheetOpen(false);
        setActionError(copy.states.changedWhileAway);
      } else {
        setProposalError(generalErrorMessage(answerError));
      }
    }
  };

  const keepTenancy = async () => {
    if (tenancyId === null) {
      return;
    }
    setActionError(null);
    try {
      await withdrawTenancyEnd.mutateAsync(tenancyId);
      setIsKeepTenancyOpen(false);
      showToast(copy.s118.endingWithdrawn);
    } catch (thrownValue) {
      const withdrawError = toAppError(thrownValue);
      setIsKeepTenancyOpen(false);
      setActionError(
        withdrawError.code === "INVALID_STATE_TRANSITION"
          ? copy.states.changedWhileAway
          : generalErrorMessage(withdrawError),
      );
      if (withdrawError.code === "INVALID_STATE_TRANSITION") {
        void refresh();
      }
    }
  };

  const saveRevisedDeductions = async (
    revision: Schema<"LandlordReviseDeductionsRequest">,
  ) => {
    if (!tenancy) {
      return;
    }
    setReviseError(null);
    try {
      await reviseDeductions.mutateAsync({
        tenancyId: tenancy.id,
        version: tenancy.version,
        revision,
      });
      setIsReviseDeductionsOpen(false);
      showToast(copy.s118.deductionsUpdated);
    } catch (thrownValue) {
      const revisionError = toAppError(thrownValue);
      if (
        revisionError.code === "DEDUCTIONS_ALREADY_AGREED" ||
        revisionError.code === "INVALID_STATE_TRANSITION"
      ) {
        // The hook refetches the tenancy; the card follows the new state.
        setIsReviseDeductionsOpen(false);
        setActionError(copy.states.changedWhileAway);
      } else {
        setReviseError(revisionError);
      }
    }
  };
  const reviseErrorMessage =
    reviseError === null || reviseError.code === "DEDUCTIONS_EXCEED_DEPOSIT"
      ? null
      : reviseError.code === "CONFLICT_STALE_VERSION"
        ? copy.states.staleVersion
        : reviseError.isNetworkError
          ? copy.states.offlineWrite
          : generalErrorMessage(reviseError);

  const hasUnpaidCharge = heroState.kind !== "paid";
  const menuItems: UnitMenuItem[] = [];
  if (variant === "occupied" && canManageReminders && hasUnpaidCharge) {
    menuItems.push({
      key: "remind",
      icon: "bell",
      title: copy.s118.sendReminderNow,
      detail: isOffline
        ? copy.states.offlineWriteHelper
        : copy.s118.sendReminderNowDetail,
      onPress: () => void sendReminder(),
      isBusy: sendUnitReminder.isPending,
      isDisabled: isOffline,
    });
  }
  if (canManageProperty) {
    menuItems.push({
      key: "editUnit",
      icon: "pencil",
      title: copy.s118.editUnitDetails,
      detail: copy.s118.editUnitDetailsDetail,
      onPress: () => {
        setIsMoreSheetOpen(false);
        destinations.openAddUnit({ unitId });
      },
    });
  }
  if (tenancy) {
    menuItems.push({
      key: "history",
      icon: "clock",
      title: copy.s118.tenancyHistory,
      detail: copy.s118.tenancyHistoryDetail,
      onPress: () => {
        setIsMoreSheetOpen(false);
        setIsHistorySheetOpen(true);
      },
    });
  }

  const tenantDetail = [
    propertyName,
    copy.labels.bedrooms(unit.bedrooms),
    unit.tenancy
      ? copy.s118.since(formatMonthAndYear(unit.tenancy.startsOn))
      : undefined,
  ]
    .filter((detailPart): detailPart is string => Boolean(detailPart))
    .join(" · ");

  const reminderCharge = heroState.kind === "paid" ? null : heroState.charge;
  const reminderMessage =
    reminderCharge === null
      ? null
      : (heroState.kind === "late"
          ? copy.s118.reminderMessageOverdue
          : copy.s118.reminderMessageUpcoming)(
          tenantFirstName,
          formatNaira(reminderCharge.amountKobo),
          unitName,
          formatDayAndMonth(reminderCharge.dueOn),
        );

  const tenancyRows: KeyValueRow[] = [];
  if (hasTenancyView && unit.tenancy) {
    const rentKobo = tenancy?.terms.rentKobo ?? unit.tenancy.rentKobo;
    const frequency = tenancy?.terms.frequency ?? unit.tenancy.frequency;
    if (canSeeMoney && rentKobo !== undefined) {
      tenancyRows.push({
        label: copy.s118.tenancyRent,
        value: formatRent(rentKobo, frequency, "article"),
        isNumeric: true,
      });
    }
    tenancyRows.push({
      label: copy.s118.currentPeriod,
      value: copy.s118.period(
        formatDate(tenancy?.terms.periodStart ?? unit.tenancy.startsOn),
        formatDate(tenancy?.terms.periodEnd ?? unit.tenancy.endsOn),
      ),
    });
    if (canSeeMoney && tenancy) {
      tenancyRows.push({
        label: copy.s118.depositHeld,
        value: formatNaira(tenancy.terms.depositKobo),
        isNumeric: true,
      });
    }
    tenancyRows.push({
      label: copy.s118.gateAccess,
      value: copy.s118.gateAccessEndsWithTenancy,
    });
  }
  // Accepted terms that have not started yet (TICKETS LND-169).
  const upcomingTermsLine =
    canSeeMoney &&
    tenancy?.terms.effectiveFrom &&
    tenancy.terms.effectiveFrom > todayKey
      ? copy.s118.upcomingTerms(
          formatDate(tenancy.terms.effectiveFrom),
          formatRent(
            tenancy.terms.rentKobo,
            tenancy.terms.frequency,
            "article",
          ),
        )
      : null;

  const canShowTenancyActions =
    variant === "occupied" && canManageTenancy && tenancyId !== null;
  const renewalYear = unit.tenancy
    ? unit.tenancy.endsOn.slice(0, 4)
    : todayKey.slice(0, 4);

  return (
    <Screen
      isScrollable={false}
      margin="none"
      edges={SCREEN_EDGES}
      contentStyle={fixedHeaderScreenStyle}
    >
      <View style={{ paddingHorizontal: theme.spacing.screenMargin }}>
        <HeaderBar
          title={unitName}
          backAccessibilityLabel={copy.common.back}
          onBackPress={goBack}
          rightSlot={
            menuItems.length > 0 ? (
              <IconButton
                icon="moreHorizontal"
                accessibilityLabel={copy.s118.more}
                onPress={() => setIsMoreSheetOpen(true)}
              />
            ) : undefined
          }
        />
      </View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={[
          styles.content,
          { paddingHorizontal: theme.spacing.screenMargin },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refresh()}
            tintColor={theme.colors.accent}
          />
        }
      >
        <StaleDataBanner
          error={unitQuery.error}
          dataUpdatedAt={unitQuery.dataUpdatedAt}
          onRetryPress={() => void refresh()}
        />
        {actionError ? (
          <Banner tone="deny" announce="alert" message={actionError} />
        ) : null}

        {hasTenancyView && openDisputeId !== null ? (
          <OpenDisputeBanner
            daysLeft={disputeDaysLeft}
            isWithSupport={isDisputeWithSupport}
            onPress={
              canRespondToDisputes
                ? () => destinations.openDispute(openDisputeId)
                : undefined
            }
          />
        ) : null}
        {variant === "ending" ? (
          <TenancyEndingCard
            ending={ending}
            tenantFirstName={tenantFirstName}
            isOffline={isOffline}
            onWithdrawPress={
              canManageTenancy && ending && ending.moveOutOn >= todayKey
                ? () => setIsKeepTenancyOpen(true)
                : undefined
            }
            onEditDeductionsPress={
              canManageTenancy && ending && canReviseDeductions(ending)
                ? () => {
                    setReviseError(null);
                    setIsReviseDeductionsOpen(true);
                  }
                : undefined
            }
          />
        ) : null}
        {variant === "occupied" && proposal && proposalKind !== null ? (
          <OpenProposalBanner
            proposal={proposal}
            kind={proposalKind}
            tenantFirstName={tenantFirstName}
            onPress={() => {
              setProposalError(null);
              setIsProposalSheetOpen(true);
            }}
          />
        ) : null}

        {variant === "invited" ? (
          <Card>
            <View style={styles.cardContent}>
              <View style={styles.pillRow}>
                <StatusPill
                  tone="check"
                  label={copy.labels.inviteStatus.WAITING}
                />
              </View>
              <AppText variant="bodyLarge" weight="bold">
                {tenantName === null
                  ? copy.s118.inviteWaitingTitleUnnamed
                  : copy.s118.inviteWaitingTitle(tenantFirstName)}
              </AppText>
              <AppText variant="bodySmall" tone="secondary">
                {copy.s118.inviteWaitingBody}
              </AppText>
              <Button
                label={copy.s118.seeInvites}
                variant="secondary"
                dimension="small"
                isBlock={false}
                onPress={() => destinations.openTenantInvites("WAITING")}
              />
            </View>
          </Card>
        ) : null}

        {hasTenancyView && tenantName !== null ? (
          <UnitTenantCard
            tenantName={tenantName}
            detail={tenantDetail}
            onCallPress={callTenant}
            onWhatsAppPress={messageTenantOnWhatsApp}
          />
        ) : null}

        {hasTenancyView && canSeeMoney ? (
          <RentStatusHero
            heroState={heroState}
            rentKobo={tenancy?.terms.rentKobo ?? unit.tenancy?.rentKobo}
            paidUntil={unit.tenancy?.paidUntil ?? null}
            reminders={variant === "occupied" ? unit.rent : undefined}
            lastRemindedAt={unit.lastRemindedAt ?? null}
            onRemindersPress={
              canManageReminders ? destinations.openReminders : undefined
            }
            onRecordPaymentPress={
              canRecordPayments && tenancyId !== null
                ? () =>
                    destinations.openRecordPayment({
                      tenancyId,
                      chargeId: reminderCharge?.chargeId,
                    })
                : undefined
            }
          />
        ) : null}
        {hasTenancyView && !canSeeMoney && unit.rent ? (
          <Card>
            <View style={styles.pillRow}>
              <StatusPill
                tone={unit.rent.status === "OVERDUE" ? "deny" : "allow"}
                label={
                  unit.rent.status === "OVERDUE"
                    ? unit.rent.daysLate > 0
                      ? copy.rentStatus.daysLate(unit.rent.daysLate)
                      : copy.s118.rentOverdue
                    : copy.s118.rentUpToDate
                }
              />
            </View>
          </Card>
        ) : null}
        {hasTenancyView &&
        !canSeeMoney &&
        canRecordPayments &&
        tenancyId !== null ? (
          <Button
            label={copy.s118.recordCashPayment}
            variant="secondary"
            dimension="medium"
            leadingIcon={
              <Icon
                name="plus"
                size={theme.sizes.iconSmall}
                color={theme.colors.accent}
              />
            }
            onPress={() => destinations.openRecordPayment({ tenancyId })}
          />
        ) : null}

        {(variant === "vacant" || variant === "invited") &&
        canSeeMoney &&
        unit.listing?.rentKobo !== undefined ? (
          <VacantHero
            rentKobo={unit.listing.rentKobo}
            rentFrequency={unit.listing.rentFrequency}
            onInvitePress={
              variant === "vacant" && canInviteTenants
                ? () => destinations.openInviteTenant(unitId)
                : undefined
            }
          />
        ) : null}
        {variant === "vacant" && !canSeeMoney ? (
          <Card>
            <View style={styles.cardContent}>
              <View style={styles.pillRow}>
                <StatusPill tone="check" label={copy.s118.vacant} />
              </View>
              {canInviteTenants ? (
                <Button
                  label={copy.s118.inviteTenant}
                  dimension="medium"
                  onPress={() => destinations.openInviteTenant(unitId)}
                />
              ) : null}
            </View>
          </Card>
        ) : null}
        {variant === "vacantWithoutTerms" ? (
          <Card>
            <EmptyState
              icon="home"
              title={copy.s118.noTermsTitle}
              body={
                canManageProperty
                  ? copy.s118.noTermsBody
                  : copy.s118.noTermsCaretakerBody
              }
              action={
                canManageProperty
                  ? {
                      label: copy.s118.addDetails,
                      onPress: () => destinations.openAddUnit({ unitId }),
                    }
                  : undefined
              }
            />
          </Card>
        ) : null}

        {hasSentReminder && reminderMessage !== null ? (
          <Card>
            <View style={styles.cardContent} accessibilityLiveRegion="polite">
              <View style={styles.sentRow}>
                <Icon
                  name="check"
                  size={theme.sizes.iconSmall}
                  color={theme.colors.status.allow.text}
                />
                <AppText variant="bodySmall" weight="bold" tone="allow">
                  {copy.s118.reminderSentTitle}
                </AppText>
              </View>
              <MessageBubble>{reminderMessage}</MessageBubble>
            </View>
          </Card>
        ) : null}

        {hasTenancyView && canSeeMoney ? (
          <View style={styles.section}>
            <SectionHeading
              title={copy.s118.paymentHistory}
              rightSlot={
                <TextLink
                  label={copy.s118.fullLedger}
                  onPress={destinations.openLedger}
                />
              }
            />
            <PaymentHistoryCard
              payments={unit.payments ?? []}
              onReceiptPress={destinations.openReceipt}
            />
          </View>
        ) : null}

        {tenancyRows.length > 0 ? (
          <View style={styles.section}>
            <SectionHeading title={copy.s118.tenancy} />
            <KeyValueCard rows={tenancyRows} />
            {upcomingTermsLine !== null ? (
              <Footnote icon="calendar">{upcomingTermsLine}</Footnote>
            ) : null}
          </View>
        ) : null}

        {canShowTenancyActions ? (
          <ListCard>
            {proposalKind === null ? (
              <ListRow
                title={copy.s118.proposeNewTerms}
                subtitle={copy.s118.proposeNewTermsDetail(
                  renewalYear,
                  tenantFirstName,
                )}
                trailing={<RowChevron />}
                onPress={() =>
                  destinations.openProposeTerms({ tenancyId, unitId })
                }
              />
            ) : null}
            <ListRow
              title={copy.s118.endTenancy}
              titleTone="deny"
              subtitle={copy.s118.endTenancyDetail}
              trailing={<RowChevron />}
              onPress={() => destinations.openEndTenancy({ tenancyId, unitId })}
            />
          </ListCard>
        ) : null}

        {hasTenancyView ? (
          <Footnote icon="lock">{copy.s118.footnote(tenantFirstName)}</Footnote>
        ) : null}
      </ScrollView>

      <UnitMoreSheet
        isOpen={isMoreSheetOpen}
        onClose={() => setIsMoreSheetOpen(false)}
        items={menuItems}
      />
      <TenancyHistorySheet
        isOpen={isHistorySheetOpen}
        onClose={() => setIsHistorySheetOpen(false)}
        history={tenancy?.history ?? []}
      />
      {proposal && proposalKind !== null ? (
        <ProposedTermsSheet
          isOpen={isProposalSheetOpen && !isWithdrawTermsOpen}
          onClose={() => setIsProposalSheetOpen(false)}
          proposal={proposal}
          kind={proposalKind}
          tenantFirstName={tenantFirstName}
          parentProposal={parentProposal}
          isOffline={isOffline}
          pendingAnswer={
            answerProposal.isPending ? answerProposal.variables.answer : null
          }
          errorMessage={proposalError}
          onWithdrawPress={() => setIsWithdrawTermsOpen(true)}
          onAcceptPress={() => void answerOpenProposal("accept")}
          onDeclinePress={() => void answerOpenProposal("decline")}
          onSuggestAgainPress={() => {
            setIsProposalSheetOpen(false);
            if (tenancyId !== null) {
              destinations.openProposeTerms({
                tenancyId,
                unitId,
                parentProposalId: proposal.id,
              });
            }
          }}
        />
      ) : null}
      <ConfirmSheet
        isOpen={isWithdrawTermsOpen}
        onClose={() => setIsWithdrawTermsOpen(false)}
        title={copy.s118.withdrawTermsTitle}
        body={copy.s118.withdrawTermsBody}
        confirmLabel={copy.s118.withdraw}
        cancelLabel={copy.common.cancel}
        isDestructive
        isConfirming={answerProposal.isPending}
        onConfirm={() => void answerOpenProposal("withdraw")}
      />
      {tenancy && ending ? (
        <ReviseDeductionsSheet
          isOpen={isReviseDeductionsOpen}
          onClose={() => setIsReviseDeductionsOpen(false)}
          depositKobo={tenancy.terms.depositKobo}
          savedDeductions={ending.deductions}
          tenantFirstName={tenantFirstName}
          isSaving={reviseDeductions.isPending}
          isOffline={isOffline}
          errorMessage={reviseErrorMessage}
          deductionsError={
            reviseError?.code === "DEDUCTIONS_EXCEED_DEPOSIT"
              ? copy.s124.deductionsExceedDeposit
              : undefined
          }
          onSave={(revision) => void saveRevisedDeductions(revision)}
        />
      ) : null}
      <ConfirmSheet
        isOpen={isKeepTenancyOpen}
        onClose={() => setIsKeepTenancyOpen(false)}
        title={copy.s118.keepTenancyTitle}
        body={copy.s118.keepTenancyBody(tenantFirstName)}
        confirmLabel={copy.s118.keepTenancy}
        cancelLabel={copy.common.cancel}
        isConfirming={withdrawTenancyEnd.isPending}
        onConfirm={() => void keepTenancy()}
      />
    </Screen>
  );
}

/** The tab bar sits under this screen, so the bottom inset is not ours. */
const SCREEN_EDGES = ["top", "left", "right"] as const;

function reminderErrorMessage(reminderError: AppError): string {
  if (reminderError.code !== "REMINDER_PAUSED") {
    return generalErrorMessage(reminderError);
  }
  // The platform's message carries the reason for the pause.
  return reminderError.message &&
    reminderError.message !== copy.s118.remindersPaused
    ? `${copy.s118.remindersPaused} ${reminderError.message}`
    : copy.s118.remindersPaused;
}

function RowChevron() {
  const theme = useTheme();
  return (
    <Icon
      name="chevronRight"
      size={theme.sizes.iconSmall}
      color={theme.colors.textPlaceholder}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: 16, paddingTop: 8, paddingBottom: 32 },
  section: { gap: 12 },
  cardContent: { gap: 10 },
  pillRow: { flexDirection: "row" },
  sentRow: { flexDirection: "row", alignItems: "center", gap: 8 },
});
