// 46 · Buy power (Power.dc.html)
import { formatNaira, maskPowerToken } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  EmptyState,
  Footnote,
  HeaderBar,
  KeyValueCard,
  ListCard,
  ListRow,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonHero,
  SkeletonKeyValueCard,
} from "@gatepass/mobile-ui";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { FocusRingPressable as Pressable } from "@gatepass/mobile-ui";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useCan, useTenantContext } from "../../../lib/access";
import { useIsOnline } from "../../../lib/connectivity";
import { toAppError } from "../../../lib/errors";
import { usePendingPowerPurchase } from "../../../state/moneyState";
import { AmountPresetGrid } from "../components/AmountPresetGrid";
import { MeterHeroCard } from "../components/MeterHeroCard";
import { useMeters, usePowerPurchases } from "../hooks/useMeters";
import { usePowerQuotes } from "../hooks/usePowerQuotes";
import {
  DEFAULT_AMOUNT_KOBO,
  PRESET_AMOUNTS_KOBO,
  deliveredPurchases,
  discoName,
  lastUnitsOfMeter,
  recentTokenDetail,
} from "../model/power";

/** How many delivered tokens "Recent tokens" lists. */
const RECENT_TOKEN_COUNT = 3;

/** The platform has no meters to give for this home (`404 NOT_FOUND`). */
function isNothingThere(thrownValue: unknown): boolean {
  if (thrownValue === null || thrownValue === undefined) {
    return false;
  }
  const appError = toAppError(thrownValue);
  return appError.status === 404 || appError.code === "NOT_FOUND";
}

/** The banner of a quote the platform refused, or `null` when it answered. */
function quoteRefusalMessage(
  thrownValue: unknown,
  meterDiscoName: string,
): string | null {
  if (thrownValue === null || thrownValue === undefined) {
    return null;
  }
  const appError = toAppError(thrownValue);
  if (appError.code === "VENDING_UNAVAILABLE") {
    return copy.power.buy.vendingUnavailable(meterDiscoName);
  }
  if (appError.code === "POWER_AMOUNT_OUT_OF_RANGE") {
    const minimumKobo = appError.numberDetail("minimumKobo");
    const maximumKobo = appError.numberDetail("maximumKobo");
    return minimumKobo !== undefined && maximumKobo !== undefined
      ? copy.power.buy.amountOutOfRangeBetween(
          formatNaira(minimumKobo),
          formatNaira(maximumKobo),
        )
      : copy.power.buy.amountOutOfRange;
  }
  return copy.power.buy.quoteFailed;
}

/**
 * Buy a prepaid token for a saved meter: choose one of four amounts, see
 * the fee and the estimated units, then "Pay". Paying opens the payment
 * method sheet; the token itself is shown by `PowerPurchase`. A home
 * without a meter is sent to 47 · Add a meter first.
 */
export function Power() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"Power">();
  const isOnline = useIsOnline();
  const canBuyPower = useCan("power.buy");
  const tenantContext = useTenantContext();
  const pendingPowerPurchase = usePendingPowerPurchase();
  const metersQuery = useMeters({ isEnabled: canBuyPower });
  const purchasesQuery = usePowerPurchases({ isEnabled: canBuyPower });
  const [selectedAmountKobo, setSelectedAmountKobo] =
    useState<number>(DEFAULT_AMOUNT_KOBO);

  const meters =
    metersQuery.data ?? (isNothingThere(metersQuery.error) ? [] : undefined);
  const selectedMeter =
    meters?.find((meter) => meter.id === route.params?.meterId) ?? meters?.[0];
  const isPrepaid = selectedMeter?.type === "PREPAID";
  const quotesQuery = usePowerQuotes(
    selectedMeter && isPrepaid ? selectedMeter.id : null,
  );
  const selectedQuote = quotesQuery.data?.find(
    (quote) => quote.amountKobo === selectedAmountKobo,
  );
  const quoteRefusal =
    selectedMeter && quotesQuery.isError
      ? quoteRefusalMessage(quotesQuery.error, discoName(selectedMeter.disco))
      : null;
  const purchases = purchasesQuery.data ?? [];
  const recentTokens = deliveredPurchases(purchases).slice(
    0,
    RECENT_TOKEN_COUNT,
  );

  const header = (
    <HeaderBar
      title={copy.power.buy.title}
      backAccessibilityLabel={copy.common.back}
      onBackPress={navigation.goBack}
    />
  );

  if (!canBuyPower) {
    return (
      <Screen>
        {header}
        <EmptyState
          icon="lock"
          title={copy.power.buy.notAllowedTitle}
          body={copy.power.buy.notAllowedBody}
        />
      </Screen>
    );
  }

  if (meters === undefined) {
    return (
      <Screen>
        {header}
        {metersQuery.isError ? (
          <LoadFailedState
            error={metersQuery.error}
            title={copy.power.buy.loadFailedTitle}
            onRetryPress={() => void metersQuery.refetch()}
            isRetrying={metersQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={copy.power.buy.loadingLabel}>
            <View style={styles.content}>
              <SkeletonHero height={168} />
              <View style={styles.skeletonGrid}>
                <SkeletonBlock height={72} width="47%" />
                <SkeletonBlock height={72} width="47%" />
                <SkeletonBlock height={72} width="47%" />
                <SkeletonBlock height={72} width="47%" />
              </View>
              <SkeletonKeyValueCard rowCount={2} />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  if (selectedMeter === undefined) {
    return (
      <Screen>
        {header}
        <EmptyState
          icon="bolt"
          title={copy.power.buy.noMeterTitle}
          action={{
            label: copy.power.buy.noMeterAction,
            onPress: () => navigation.navigate("AddMeter"),
          }}
        />
      </Screen>
    );
  }

  const canPay = isOnline && isPrepaid && selectedQuote !== undefined;

  function pay() {
    if (selectedMeter === undefined || selectedQuote === undefined) {
      return;
    }
    navigation.navigate("PaymentMethodSheet", {
      meterId: selectedMeter.id,
      amountKobo: selectedQuote.amountKobo,
      feeKobo: selectedQuote.feeKobo,
    });
  }

  return (
    <Screen
      footer={
        <Button
          label={
            selectedQuote
              ? copy.power.buy.pay(
                  formatNaira(selectedQuote.amountKobo + selectedQuote.feeKobo),
                )
              : copy.power.buy.payNoAmount
          }
          disabled={!canPay}
          onPress={pay}
        />
      }
    >
      {header}
      <View style={styles.content}>
        {pendingPowerPurchase !== null ? (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              navigation.navigate("PowerPurchase", {
                purchaseId: pendingPowerPurchase.purchaseId,
              })
            }
          >
            <Banner
              tone="check"
              variant="row"
              icon="bolt"
              message={copy.power.buy.pendingBanner}
            />
          </Pressable>
        ) : null}
        {!isOnline ? (
          <Banner tone="check" variant="row" message={copy.power.buy.offline} />
        ) : null}
        <MeterHeroCard
          meter={selectedMeter}
          unitLabel={tenantContext?.unitLabel}
          lastUnits={lastUnitsOfMeter(purchases, selectedMeter.id)}
          onPress={() =>
            navigation.navigate("MeterSwitcherSheet", {
              selectedMeterId: selectedMeter.id,
            })
          }
        />
        {!isPrepaid ? (
          <Banner
            tone="neutral"
            variant="row"
            icon="info"
            message={copy.power.buy.postpaidNote}
          />
        ) : null}
        {quoteRefusal !== null && isOnline ? (
          <View style={styles.refusal}>
            <Banner
              tone="deny"
              variant="row"
              announce="alert"
              message={quoteRefusal}
            />
            <Button
              variant="text"
              dimension="small"
              label={copy.common.tryAgain}
              isLoading={quotesQuery.isFetching}
              onPress={() => void quotesQuery.refetch()}
            />
          </View>
        ) : null}
        {isPrepaid ? (
          <>
            <View style={styles.section}>
              <AppText variant="eyebrow" tone="secondary">
                {copy.power.buy.amountHeading}
              </AppText>
              <AmountPresetGrid
                amountsKobo={PRESET_AMOUNTS_KOBO}
                selectedAmountKobo={selectedAmountKobo}
                onSelectAmount={setSelectedAmountKobo}
                quotes={quotesQuery.data}
                isLoadingQuotes={quotesQuery.isPending && isOnline}
              />
            </View>
            {selectedQuote ? (
              <KeyValueCard
                rows={[
                  {
                    label: copy.power.buy.tokenValue,
                    value: formatNaira(selectedQuote.amountKobo),
                    isNumeric: true,
                  },
                  {
                    label: copy.power.buy.convenienceFee,
                    value: formatNaira(selectedQuote.feeKobo),
                    isNumeric: true,
                  },
                ]}
              />
            ) : quotesQuery.isPending && isOnline ? (
              <SkeletonKeyValueCard rowCount={2} />
            ) : null}
          </>
        ) : null}
        {recentTokens.length > 0 ? (
          <View style={styles.section}>
            <AppText variant="eyebrow" tone="secondary">
              {copy.power.buy.recentTokensHeading}
            </AppText>
            <ListCard accessibilityLabel={copy.power.buy.recentTokensHeading}>
              {recentTokens.map((purchase) => {
                const detail = recentTokenDetail(purchase);
                return (
                  <ListRow
                    key={purchase.id}
                    title={maskPowerToken(purchase.token ?? "")}
                    subtitle={detail}
                    accessibilityLabel={copy.power.buy.recentTokenLabel(detail)}
                    trailing={
                      <AppText variant="bodySmall" weight="semiBold" tone="accent">
                        {copy.power.buy.view}
                      </AppText>
                    }
                    onPress={() =>
                      navigation.navigate("PowerPurchase", {
                        purchaseId: purchase.id,
                      })
                    }
                  />
                );
              })}
            </ListCard>
          </View>
        ) : null}
        {isPrepaid ? (
          <Footnote icon="repeat">{copy.power.buy.reassurance}</Footnote>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 18, paddingBottom: 16 },
  section: { gap: 10 },
  refusal: { gap: 4, alignItems: "flex-start" },
  skeletonGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    gap: 12,
  },
});
