// 43 · Report sent (DisputeSent.dc.html)
import {
  AppText,
  Card,
  ConfirmSheet,
  HeaderBar,
  type KeyValueRow,
  ResultScreen,
  Screen,
  SkeletonBlock,
  SkeletonGroup,
  SkeletonKeyValueCard,
  useToast,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { LoadFailedState } from "../../../components/LoadFailedState";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { useReportUnhandledError } from "../../../lib/globalErrors";
import { useTenancy } from "../../tenancy";
import { useDispute, useWithdrawDispute } from "../hooks/useDisputes";
import {
  disputeHeadingAndBody,
  disputePaymentWords,
  disputeStatusWords,
  isDisputeOver,
} from "../model/disputeView";

/**
 * The case after "Send report", and the same case opened again later: its
 * number, where it stands and what happened to the payment record. While
 * the landlord has not answered the report can be withdrawn. Straight
 * after sending, the swipe and the Android back button are off: the form
 * is gone and "Back to payments" is the way on.
 */
export function DisputeSent() {
  const navigation = useTenantNavigation();
  const route = useTenantRoute<"DisputeSent">();
  const { disputeId, isNew = false } = route.params;
  const isOnline = useIsOnline();
  const showToast = useToast();
  const reportUnhandledError = useReportUnhandledError();
  const sentCopy = copy.disputes.disputeSent;
  const disputeQuery = useDispute(disputeId);
  const withdrawDispute = useWithdrawDispute();
  const landlordName = useTenancy().data?.landlord.name;
  const [isWithdrawSheetOpen, setWithdrawSheetOpen] = useState(false);
  const dispute = disputeQuery.data;

  useEffect(() => {
    if (!isNew) {
      return undefined;
    }
    navigation.setOptions({ gestureEnabled: false });
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => true,
    );
    return () => subscription.remove();
  }, [isNew, navigation]);

  function backToPayments() {
    navigation.popToTop();
    navigation.navigate("MainTabs", { screen: "Payments" });
  }

  function withdraw() {
    withdrawDispute.mutate(disputeId, {
      onSuccess() {
        setWithdrawSheetOpen(false);
        showToast(sentCopy.withdrawnToast);
      },
      onError(thrownValue) {
        setWithdrawSheetOpen(false);
        reportUnhandledError(thrownValue);
      },
    });
  }

  if (dispute === undefined) {
    return (
      <Screen>
        <HeaderBar
          backAccessibilityLabel={copy.common.back}
          onBackPress={isNew ? backToPayments : navigation.goBack}
        />
        {disputeQuery.isError ? (
          <LoadFailedState
            error={disputeQuery.error}
            title={sentCopy.loadFailedTitle}
            onRetryPress={() => void disputeQuery.refetch()}
            isRetrying={disputeQuery.isRefetching}
          />
        ) : (
          <SkeletonGroup accessibilityLabel={sentCopy.loading}>
            <SkeletonBlock height={96} width={96} shape="card" />
            <SkeletonBlock height={28} width="60%" />
            <SkeletonBlock height={16} />
            <SkeletonKeyValueCard rowCount={3} />
          </SkeletonGroup>
        )}
      </Screen>
    );
  }

  const isOver = isDisputeOver(dispute);
  const isResolvedForTenant = isOver && dispute.resolution !== "WITHDRAWN";
  const { heading, body } = disputeHeadingAndBody(dispute, landlordName);
  const summaryRows: KeyValueRow[] = [
    { label: sentCopy.caseLabel, value: dispute.reference, isNumeric: true },
    { label: sentCopy.statusLabel, value: disputeStatusWords(dispute) },
    { label: sentCopy.paymentLabel, value: disputePaymentWords(dispute) },
  ];
  const canWithdraw = dispute.status === "WAITING_FOR_LANDLORD";

  return (
    <>
      <ResultScreen
        scheme="light"
        tone={isResolvedForTenant ? "accent" : "check"}
        iconName={isResolvedForTenant ? "check" : "warning"}
        heading={heading}
        body={body}
        summaryRows={summaryRows}
        primaryAction={{
          label: sentCopy.backToPayments,
          onPress: backToPayments,
        }}
        secondaryAction={{
          label: sentCopy.chatWithSupport,
          onPress: () =>
            navigation.navigate("SupportChat", {
              draft: sentCopy.supportDraft(dispute.reference),
            }),
        }}
        tertiaryAction={
          canWithdraw && isOnline
            ? {
                label: sentCopy.withdraw,
                onPress: () => setWithdrawSheetOpen(true),
              }
            : undefined
        }
      >
        {dispute.responseNote ? (
          <Card>
            <View style={styles.reply}>
              <AppText variant="meta" tone="secondary">
                {landlordName
                  ? sentCopy.replyLabel(landlordName)
                  : sentCopy.replyLabelFallback}
              </AppText>
              <AppText>{dispute.responseNote}</AppText>
            </View>
          </Card>
        ) : null}
      </ResultScreen>
      <ConfirmSheet
        isOpen={isWithdrawSheetOpen}
        onClose={() => setWithdrawSheetOpen(false)}
        title={sentCopy.withdrawTitle}
        body={sentCopy.withdrawBody}
        confirmLabel={sentCopy.withdrawConfirm}
        cancelLabel={sentCopy.withdrawCancel}
        onConfirm={withdraw}
        isDestructive
        isConfirming={withdrawDispute.isPending}
      />
    </>
  );
}

const styles = StyleSheet.create({
  reply: { gap: 4 },
});
