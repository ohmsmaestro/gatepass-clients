// 135 · Settlements (Settlements.dc.html)
import {
  AppText,
  Button,
  EmptyState,
  HeaderBar,
  Icon,
  ListCard,
  Screen,
  SkeletonGroup,
  SkeletonHero,
  SkeletonListCard,
  useTheme,
} from "@gatepass/mobile-ui";
import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import {
  useBackWithFallback,
  useLandlordDestinations,
} from "../../../navigation/destinations";
import { useLandlordRoute } from "../../../navigation/types";
import { OptionListSheet } from "../../../shared/components/OptionListSheet";
import { copy } from "../../../shared/copy/en";
import { LoadFailedState } from "../../../shared/states/LoadFailedState";
import { useWritesDisabledOffline } from "../../../shared/states/OfflineWriteNotice";
import { StaleDataBanner } from "../../../shared/states/StaleDataBanner";
import { MonthSwitcher } from "../components/MonthSwitcher";
import { SettlementRow } from "../components/SettlementRow";
import { SettlementsSummaryCard } from "../components/SettlementsSummaryCard";
import { useSettlements } from "../hooks/usePayoutQueries";
import {
  type StatementFormat,
  useStatementDownload,
} from "../hooks/useStatementDownload";
import {
  currentMonth,
  monthAndYear,
  monthFromParameter,
  monthName,
  nextPayoutText,
  settlementMonthSummary,
  settlementRow,
  shiftMonth,
} from "../model/settlements";
import { analytics } from "../../../shared/analytics/analytics";
import { useTrackWhen } from "../../../shared/analytics/analytics";
import { EmailCopyOption } from "../../../shared/exports/EmailCopyOption";
import { fixedHeaderScreenStyle } from "../../../shared/components/fixedHeaderScreen";

const STATEMENT_FORMAT_OPTIONS: readonly {
  value: StatementFormat;
  label: string;
}[] = [
  { value: "PDF", label: copy.exports.pdf },
  { value: "CSV", label: copy.exports.csv },
];

/**
 * The payouts from Gatepass to the landlord's bank for one month: the
 * total paid out, the next payout and each payout with its status. The
 * arrows beside the month name change the month; rows are not tappable.
 * "Download statement" asks PDF or CSV and exports the month shown. Back
 * returns to the previous screen, or to 133 when there is none.
 */
export function SettlementsScreen() {
  const theme = useTheme();
  const route = useLandlordRoute<"Settlements">();
  const destinations = useLandlordDestinations();
  const goBack = useBackWithFallback(destinations.openPayoutAccount);
  const isOffline = useWritesDisabledOffline();
  const [month, setMonth] = useState(() =>
    monthFromParameter(route.params?.month),
  );
  const settlementsQuery = useSettlements(month);
  const statementDownload = useStatementDownload("SETTLEMENT_STATEMENT");
  const [isFormatSheetOpen, setIsFormatSheetOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  useTrackWhen(true, () => analytics.track("lnd_settlements_viewed"));

  const isCurrentMonth = month === currentMonth();
  const settlements = settlementsQuery.data;
  const rows = useMemo(
    () => (settlements?.items ?? []).map(settlementRow),
    [settlements],
  );

  function refresh() {
    setIsRefreshing(true);
    void settlementsQuery.refetch().finally(() => setIsRefreshing(false));
  }

  function renderContent() {
    if (settlements === undefined) {
      if (settlementsQuery.isError) {
        return (
          <LoadFailedState
            error={settlementsQuery.error}
            onRetryPress={() => void settlementsQuery.refetch()}
            isRetrying={settlementsQuery.isFetching}
          />
        );
      }
      return (
        <SkeletonGroup accessibilityLabel={copy.s135.loading}>
          <SkeletonHero height={150} />
          <SkeletonListCard rowCount={5} />
        </SkeletonGroup>
      );
    }
    const staleDataBanner = (
      <StaleDataBanner
        error={settlementsQuery.error}
        dataUpdatedAt={settlementsQuery.dataUpdatedAt}
        onRetryPress={() => void settlementsQuery.refetch()}
      />
    );
    if (rows.length === 0 && settlements.next === null) {
      return (
        <>
          {staleDataBanner}
          {isCurrentMonth ? (
            <EmptyState
              icon="bank"
              title={copy.s135.emptyTitle}
              body={copy.s135.emptyBody}
            />
          ) : (
            <EmptyState
              variant="inline"
              title={copy.s135.emptyMonth(monthAndYear(month))}
            />
          )}
        </>
      );
    }
    const monthSummary = settlementMonthSummary(settlements);
    return (
      <>
        {staleDataBanner}
        <SettlementsSummaryCard
          monthName={monthName(month)}
          paidOutKobo={monthSummary.paidOutKobo}
          netLine={monthSummary.netLine}
          nextPayoutText={
            isCurrentMonth && settlements.next
              ? nextPayoutText(settlements.next)
              : undefined
          }
        />
        {rows.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="eyebrow" tone="secondary">
              {copy.s135.recentPayouts}
            </AppText>
            <ListCard accessibilityLabel={copy.s135.recentPayouts}>
              {rows.map((row) => (
                <SettlementRow key={row.id} settlement={row} />
              ))}
            </ListCard>
          </View>
        ) : null}
        <Button
          label={copy.s135.downloadStatement}
          variant="secondary"
          leadingIcon={
            <Icon
              name="document"
              size={theme.sizes.iconSmall}
              color={theme.colors.textPrimary}
            />
          }
          isLoading={statementDownload.preparingFormat !== null}
          disabled={isOffline}
          onPress={() => setIsFormatSheetOpen(true)}
        />
      </>
    );
  }

  return (
    <Screen isScrollable={false} contentStyle={fixedHeaderScreenStyle}>
      <HeaderBar
        title={copy.s135.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={goBack}
      />
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={refresh}
            tintColor={theme.colors.accent}
          />
        }
      >
        <MonthSwitcher
          monthLabel={monthAndYear(month)}
          onPreviousPress={() => setMonth(shiftMonth(month, -1))}
          onNextPress={
            isCurrentMonth ? undefined : () => setMonth(shiftMonth(month, 1))
          }
        />
        {renderContent()}
      </ScrollView>
      <OptionListSheet<StatementFormat>
        isOpen={isFormatSheetOpen}
        onClose={() => setIsFormatSheetOpen(false)}
        title={copy.s135.downloadStatement}
        options={STATEMENT_FORMAT_OPTIONS}
        selectedValue={null}
        onSelect={(format) => void statementDownload.download(month, format)}
        footer={
          <EmailCopyOption
            isChecked={statementDownload.wantsEmailCopy}
            onChangeChecked={statementDownload.setWantsEmailCopy}
          />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, gap: 16, paddingTop: 8, paddingBottom: 24 },
  section: { gap: 10 },
});
