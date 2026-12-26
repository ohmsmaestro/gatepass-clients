// 46 · Buy power (Power.dc.html)
import { formatNaira } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Button,
  EmptyState,
  HeaderBar,
  ResultScreen,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
} from "@gatepass/mobile-ui";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { amountBandOf, analytics } from "../../../lib/analytics";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { afterPowerPurchaseSettled } from "../../../data/invalidate";
import { useIsOnline } from "../../../lib/connectivity";
import {
  useMoneyStateStore,
  usePendingPayment,
} from "../../../state/moneyState";
import { useSavedMoneyRecordsStore } from "../../../state/savedMoneyRecords";
import { PendingTokenView } from "../components/PendingTokenView";
import { TokenReadyView } from "../components/TokenReadyView";
import { useMeters, usePowerPurchases } from "../hooks/useMeters";
import { usePowerPurchase } from "../hooks/usePowerPurchase";
import {
  deliveredInSeconds,
  maximumAttemptsOf,
  discoNameOfMeter,
  isSettledPurchase,
  shownAttemptOf,
  totalKoboOf,
} from "../model/power";

/** A purchase that is still vending shows a spinner this long before state B. */
const SPINNER_MILLISECONDS = 5_000;

/**
 * One electricity purchase after "Pay": a short spinner, then "Your token
 * is on its way" while the DisCo is retried (state B), the token when it
 * is delivered (state C) or the refund when every try failed (TEN-187).
 * Opened with the purchase id, or with the reference of a receipt or a
 * history row. A delivered token is saved on the phone, so it can be read
 * again without internet. The token is never logged.
 */
export function PowerPurchase() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"PowerPurchase">();
  const queryClient = useQueryClient();
  const isOnline = useIsOnline();
  const activeTenancyId = useSessionStore((session) => session.activeTenancyId);
  const pendingPayment = usePendingPayment();
  const savedTokens = useSavedMoneyRecordsStore((records) => records.powerTokens);
  const metersQuery = useMeters();

  const { purchaseId: routePurchaseId, reference } = route.params;
  const needsLookup = routePurchaseId === undefined && reference !== undefined;
  const purchasesQuery = usePowerPurchases({ isEnabled: needsLookup });
  const purchaseId =
    routePurchaseId ??
    purchasesQuery.data?.find((purchase) => purchase.reference === reference)
      ?.id ??
    null;
  const purchaseQuery = usePowerPurchase(purchaseId);

  const savedPurchase = savedTokens.find(
    (savedToken) =>
      savedToken.tenancyId === activeTenancyId &&
      (savedToken.purchase.id === purchaseId ||
        (reference !== undefined && savedToken.purchase.reference === reference)),
  )?.purchase;
  const purchase = purchaseQuery.data ?? savedPurchase;
  const isSavedCopy = purchaseQuery.data === undefined && purchase !== undefined;
  const meter = metersQuery.data?.find(
    (savedMeter) => savedMeter.id === purchase?.meterId,
  );

  const [hasSpinnerEnded, setHasSpinnerEnded] = useState(false);
  useEffect(() => {
    const timeoutHandle = setTimeout(
      () => setHasSpinnerEnded(true),
      SPINNER_MILLISECONDS,
    );
    return () => clearTimeout(timeoutHandle);
  }, []);

  // A purchase that settles is saved, the "token on its way" pointer is
  // dropped and, when it settled while this screen watched, the lists
  // that show it are read again.
  const livePurchase = purchaseQuery.data;
  const hasWatchedItWait = useRef(false);
  const handledPurchaseId = useRef<string | null>(null);
  useEffect(() => {
    if (livePurchase === undefined || activeTenancyId === null) {
      return;
    }
    if (!isSettledPurchase(livePurchase)) {
      hasWatchedItWait.current = true;
      return;
    }
    if (handledPurchaseId.current === livePurchase.id) {
      return;
    }
    handledPurchaseId.current = livePurchase.id;
    if (hasWatchedItWait.current) {
      // Only a purchase this screen saw settle; an old one is just read.
      analytics.track(
        livePurchase.status === "DELIVERED"
          ? "power_token_delivered"
          : "power_refunded",
        {
          amount_band: amountBandOf(totalKoboOf(livePurchase)),
          seconds_to_token: deliveredInSeconds(livePurchase) ?? undefined,
          attempts: shownAttemptOf(livePurchase),
        },
      );
    }
    if (livePurchase.status === "DELIVERED" && livePurchase.token !== null) {
      useSavedMoneyRecordsStore
        .getState()
        .savePowerToken(activeTenancyId, livePurchase);
    }
    const moneyState = useMoneyStateStore.getState();
    const wasPending =
      moneyState.pendingPowerPurchase?.purchaseId === livePurchase.id;
    moneyState.clearPendingPowerPurchase(livePurchase.id);
    if (wasPending || hasWatchedItWait.current) {
      void afterPowerPurchaseSettled(queryClient, activeTenancyId);
    }
  }, [livePurchase, activeTenancyId, queryClient]);

  function goHome() {
    navigation.navigate("MainTabs", { screen: "Home" });
  }

  function goToBuyPower() {
    navigation.popTo(
      "Power",
      purchase ? { meterId: purchase.meterId } : undefined,
    );
  }

  const plainHeader = (
    <HeaderBar
      backAccessibilityLabel={copy.common.back}
      onBackPress={navigation.goBack}
    />
  );

  if (purchase === undefined) {
    const lookupFailed = needsLookup && purchaseId === null;
    const failure = lookupFailed ? purchasesQuery.error : purchaseQuery.error;
    const isLoading = lookupFailed
      ? purchasesQuery.isPending
      : purchaseQuery.isPending;
    return (
      <Screen>
        {plainHeader}
        {failure ? (
          <LoadFailedState
            error={failure}
            title={copy.power.pending.loadFailedTitle}
            onRetryPress={() =>
              void (lookupFailed
                ? purchasesQuery.refetch()
                : purchaseQuery.refetch())
            }
            isRetrying={
              lookupFailed ? purchasesQuery.isFetching : purchaseQuery.isFetching
            }
          />
        ) : isLoading && (purchaseId !== null || needsLookup) ? (
          <SkeletonGroup accessibilityLabel={copy.power.pending.loadingLabel}>
            <View style={styles.skeleton}>
              <SkeletonBlock height={96} width={96} />
              <SkeletonBlock height={28} width="70%" shape="line" />
              <SkeletonKeyValueCard rowCount={3} />
            </View>
          </SkeletonGroup>
        ) : (
          <EmptyState icon="bolt" title={copy.states.notFound} />
        )}
      </Screen>
    );
  }

  if (purchase.status === "DELIVERED" && purchase.token !== null) {
    return (
      <Screen scheme="power">
        <TokenReadyView
          purchase={purchase}
          meter={meter}
          isSavedCopy={isSavedCopy && (purchaseQuery.isError || !isOnline)}
          onBackPress={goToBuyPower}
          onDonePress={goHome}
          onAddMeterPress={() => navigation.navigate("AddMeter")}
        />
      </Screen>
    );
  }

  if (purchase.status === "REFUNDED") {
    return (
      <ResultScreen
        scheme="light"
        iconName="bolt"
        tone="check"
        heading={copy.power.refunded.heading}
        body={copy.power.refunded.body(
          discoNameOfMeter(meter),
          purchase.attempt >= 1
            ? purchase.attempt
            : maximumAttemptsOf(purchase),
          formatNaira(totalKoboOf(purchase)),
        )}
        primaryAction={{
          label: copy.power.refunded.tryAgain,
          onPress: goToBuyPower,
        }}
        secondaryAction={{ label: copy.power.refunded.done, onPress: goHome }}
      />
    );
  }

  if (purchase.status === "AWAITING_PAYMENT") {
    const matchingPayment =
      pendingPayment !== null &&
      (pendingPayment.purchaseId === purchase.id ||
        (purchase.intentId !== undefined &&
          pendingPayment.intentId === purchase.intentId))
        ? pendingPayment
        : null;
    const pendingRoute =
      matchingPayment?.method === "BANK_TRANSFER"
        ? "TransferPending"
        : matchingPayment?.method === "USSD"
          ? "UssdPending"
          : null;
    return (
      <Screen
        footer={
          <View style={styles.footer}>
            {matchingPayment !== null && pendingRoute !== null ? (
              <Button
                label={copy.power.pending.continuePayment}
                onPress={() =>
                  navigation.navigate(pendingRoute, {
                    intentId: matchingPayment.intentId,
                  })
                }
              />
            ) : null}
            <Button
              variant="text"
              label={copy.power.pending.goHome}
              onPress={goHome}
            />
          </View>
        }
      >
        {plainHeader}
        <View style={styles.waiting}>
          <ActivityIndicator />
          <AppText variant="heading" align="center" accessibilityRole="header">
            {copy.power.pending.awaitingPaymentHeading}
          </AppText>
          <AppText variant="body" tone="secondary" align="center">
            {copy.power.pending.awaitingPaymentBody(
              formatNaira(totalKoboOf(purchase)),
            )}
          </AppText>
        </View>
      </Screen>
    );
  }

  const isBrieflyVending =
    purchase.status === "VENDING" && purchase.attempt <= 1 && !hasSpinnerEnded;

  return (
    <Screen
      footer={
        <Button
          variant="text"
          label={copy.power.pending.goHome}
          onPress={goHome}
        />
      }
    >
      {isBrieflyVending ? (
        <View style={styles.waiting} accessibilityLiveRegion="polite">
          <ActivityIndicator />
          <AppText variant="body" tone="secondary" align="center">
            {copy.power.pending.gettingToken}
          </AppText>
        </View>
      ) : (
        <PendingTokenView
          purchase={purchase}
          meterDiscoName={discoNameOfMeter(meter)}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  skeleton: { alignItems: "center", gap: 20, paddingTop: 48 },
  waiting: { alignItems: "center", gap: 16, paddingTop: 96 },
  footer: { gap: 8 },
});
