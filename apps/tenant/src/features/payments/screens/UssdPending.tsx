// Not designed (G-07) · waiting for a USSD payment, on the layout of 37 · Bank transfer pending (Transfer.dc.html)
import { formatNaira } from "@gatepass/core";
import {
  AppText,
  Banner,
  Button,
  Card,
  HeaderBar,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  useTheme,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { copyToClipboard, openInstalledApp } from "../../../lib/externalLinks";
import { PaymentStatusCard } from "../components/PaymentStatusCard";
import { usePendingPaymentScreen } from "../hooks/usePendingPaymentScreen";

const ussdCopy = copy.payments.ussd;
const transferCopy = copy.payments.transfer;
const COPIED_MILLISECONDS = 2_000;

/**
 * The code to dial for a USSD payment (TEN-173), with "Copy" and "Call",
 * and a live wait for the bank. Settles like 37: the receipt, the failure
 * screen or, when the code has run out, "Start again".
 */
export function UssdPending() {
  const theme = useTheme();
  const navigation = useTenantNavigation();
  const { params } = useTenantRoute<"UssdPending">();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const {
    paymentQuery,
    intent,
    isExpired,
    chooseAnotherMethod: cancelAndChooseAgain,
    isCancelling,
    leaveToCheckout,
  } = usePendingPaymentScreen(params.intentId);
  const [isCodeCopied, setCodeCopied] = useState(false);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => () => clearTimeout(copiedTimer.current), []);

  const header = (
    <HeaderBar title={ussdCopy.title} onBackPress={() => navigation.goBack()} />
  );

  if (intent === undefined) {
    return (
      <Screen contentStyle={styles.content}>
        {header}
        {paymentQuery.isError ? (
          <LoadFailedState
            title={transferCopy.errorTitle}
            error={paymentQuery.error}
            onRetryPress={() => void paymentQuery.refetch()}
            isRetrying={paymentQuery.isFetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={transferCopy.loadingLabel}>
            <View style={styles.content}>
              <SkeletonBlock height={132} shape="card" />
              <SkeletonBlock height={72} shape="card" />
            </View>
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const dialString = intent.ussd?.dialString;

  if (isExpired || dialString === undefined) {
    return (
      <Screen
        contentStyle={styles.content}
        footer={
          <Button label={transferCopy.startAgain} onPress={leaveToCheckout} />
        }
      >
        {header}
        <PaymentStatusCard
          state="expired"
          title={isExpired ? ussdCopy.expiredTitle : transferCopy.errorTitle}
          body={isExpired ? ussdCopy.expiredBody : ussdCopy.noCode}
        />
      </Screen>
    );
  }

  function copyCode(code: string) {
    void copyToClipboard(code).then((wasCopied) => {
      if (!wasCopied) {
        return;
      }
      setCodeCopied(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(
        () => setCodeCopied(false),
        COPIED_MILLISECONDS,
      );
    });
  }

  function dial(code: string) {
    // `#` would end the link; the dialler needs it encoded.
    void openInstalledApp(`tel:${encodeURIComponent(code)}`).then(
      (wasOpened) => {
        if (!wasOpened) {
          showToast(ussdCopy.cannotDial);
        }
      },
    );
  }

  return (
    <Screen
      contentStyle={styles.content}
      footer={
        <Button
          variant="secondary"
          label={transferCopy.useAnotherMethod}
          disabled={!isOnline}
          isLoading={isCancelling}
          onPress={cancelAndChooseAgain}
        />
      }
    >
      {header}

      <Card style={styles.code}>
        <AppText variant="bodySmall" tone="secondary" align="center">
          {ussdCopy.dialThisCode}
        </AppText>
        <AppText
          align="center"
          accessibilityLabel={dialString.split("").join(" ")}
          style={{
            fontFamily: theme.fonts.numeric.bold,
            fontSize: theme.fontSizes.statistic,
          }}
        >
          {dialString}
        </AppText>
        <AppText variant="bodySmall" tone="secondary" align="center">
          {ussdCopy.amount(formatNaira(intent.totalKobo))}
        </AppText>
        <View style={styles.codeActions}>
          <Button
            variant="secondary"
            dimension="medium"
            style={styles.codeAction}
            accessibilityLabel={
              isCodeCopied ? ussdCopy.copied : ussdCopy.copyCode
            }
            label={isCodeCopied ? ussdCopy.copied : ussdCopy.copy}
            onPress={() => copyCode(dialString)}
          />
          <Button
            dimension="medium"
            style={styles.codeAction}
            label={ussdCopy.call}
            onPress={() => dial(dialString)}
          />
        </View>
      </Card>

      {intent.warnings?.includes("CHARGE_UNDER_DISPUTE") ? (
        <Banner tone="check" message={copy.payments.checkout.underDispute} />
      ) : null}

      <PaymentStatusCard
        title={
          intent.status === "PROCESSING"
            ? transferCopy.processingTitle
            : ussdCopy.waitingTitle
        }
        body={
          intent.status === "PROCESSING"
            ? transferCopy.processingBody
            : ussdCopy.waitingBody
        }
      />

      {!isOnline ? (
        <Banner tone="check" message={transferCopy.offline} announce="alert" />
      ) : null}

      <AppText variant="bodySmall" tone="secondary" align="center">
        {ussdCopy.hint}
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16 },
  code: { gap: 8 },
  codeActions: { flexDirection: "row", gap: 10, marginTop: 8 },
  codeAction: { flex: 1 },
});
