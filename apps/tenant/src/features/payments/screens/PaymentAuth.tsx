// 36 · Confirm payment (PaymentAuth.dc.html)
import { formatNaira, formatTime } from "@gatepass/core";
import { useApiClient, useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  BottomSheetPanel,
  Button,
  MoneyText,
  PinPad,
  useToast,
} from "@gatepass/mobile-ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { usePreventScreenCapture } from "expo-screen-capture";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import {
  useTenantNavigation,
  useTenantRoute,
} from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { queryKeys } from "../../../data/keys";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useMoneyStateStore } from "../../../state/moneyState";
import { verifyPaymentPin } from "../api/paymentsApi";
import { usePaymentRouting } from "../hooks/usePaymentRouting";
import { useStartPayment } from "../hooks/useStartPayment";

const PIN_LENGTH = 4;
const authCopy = copy.payments.auth;

/**
 * The PIN sheet before a wallet or USSD payment, for bills and for
 * electricity. "Pay ₦…" appears once four digits are in; it checks the
 * PIN (`POST /auth/pin/verify`, purpose `PAYMENT`) and sends the payment
 * with the single-use token, which is never stored.
 *
 * A wrong PIN shakes the dots with the tries left; a locked PIN can only
 * be closed. Dragging down or tapping outside goes back to the checkout.
 * Screenshots are blocked while the sheet is up. The prototype's "See a
 * failed payment" link is not built.
 */
export function PaymentAuth() {
  usePreventScreenCapture();
  const navigation = useTenantNavigation();
  const { params } = useTenantRoute<"PaymentAuth">();
  const apiClient = useApiClient();
  const queryClient = useQueryClient();
  const showToast = useToast();
  const isOnline = useIsOnline();
  const lastUssdBank = useMoneyStateStore(
    (moneyState) => moneyState.lastUssdBank,
  );
  const startPayment = useStartPayment();
  const { openStarted } = usePaymentRouting();
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [isLocked, setLocked] = useState(false);
  const [shakeSignal, setShakeSignal] = useState(0);

  const verifyPin = useMutation({
    mutationFn: (enteredPin: string) => verifyPaymentPin(apiClient, enteredPin),
  });
  const isBusy = verifyPin.isPending || startPayment.isPending;
  const amountText = formatNaira(params.totalKobo);

  /** The checkout reads what is due again: the bill or the balance has changed. */
  function closeAndRefresh(toastMessage: string) {
    const tenancyId = useSessionStore.getState().activeTenancyId;
    if (tenancyId !== null) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.rentOptions(tenancyId),
      });
      void queryClient.invalidateQueries({
        queryKey: queryKeys.bills(tenancyId),
      });
    }
    showToast(toastMessage);
    navigation.goBack();
  }

  function refusePin(thrownValue: unknown) {
    const appError = toAppError(thrownValue);
    setPin("");
    setShakeSignal((currentSignal) => currentSignal + 1);
    if (appError.code === "PIN_INVALID") {
      setMessage(authCopy.wrongPin(appError.numberDetail("triesLeft")));
    } else if (appError.code === "PIN_LOCKED") {
      const lockedUntil = appError.textDetail("lockedUntil");
      setLocked(true);
      setMessage(
        lockedUntil === undefined
          ? authCopy.pinLockedNoTime
          : authCopy.pinLocked(formatTime(lockedUntil)),
      );
    } else {
      setMessage(generalErrorMessage(appError));
    }
  }

  function refusePayment(thrownValue: unknown) {
    const appError = toAppError(thrownValue);
    switch (appError.code) {
      case "WALLET_INSUFFICIENT":
        closeAndRefresh(copy.payments.checkout.walletShort);
        return;
      case "CHARGE_NOT_PAYABLE":
        closeAndRefresh(copy.payments.checkout.notPayable);
        return;
      case "PAYMENT_METHOD_UNAVAILABLE":
        closeAndRefresh(
          appError.message || copy.payments.checkout.methodUnavailable,
        );
        return;
      default:
        // The token was single-use: the PIN is asked for again.
        setPin("");
        setMessage(generalErrorMessage(appError));
    }
  }

  function pay() {
    if (pin.length !== PIN_LENGTH || isBusy) {
      return;
    }
    setMessage(undefined);
    verifyPin.mutate(pin, {
      onError: refusePin,
      onSuccess(stepUpToken) {
        const ussdBank =
          params.method === "USSD" && params.ussdBankCode !== undefined
            ? {
                code: params.ussdBankCode,
                name:
                  lastUssdBank?.code === params.ussdBankCode
                    ? lastUssdBank.name
                    : "",
              }
            : undefined;
        startPayment.mutate(
          {
            method: params.method,
            idempotencyKey: params.idempotencyKey,
            stepUpToken,
            ...(ussdBank === undefined ? {} : { ussdBank }),
            ...(params.chargeIds === undefined
              ? {}
              : { chargeIds: params.chargeIds }),
            ...(params.power === undefined ? {} : { power: params.power }),
          },
          {
            onError: refusePayment,
            onSuccess: ({ intent, purchaseId }) =>
              openStarted({
                intent,
                method: params.method,
                purchaseId,
                transition: "replace",
              }),
          },
        );
      },
    });
  }

  return (
    <BottomSheetPanel
      title={params.title}
      onClose={() => navigation.goBack()}
      isDismissible={!isBusy}
    >
      <View style={styles.content}>
        <View style={styles.summary}>
          <MoneyText amountKobo={params.totalKobo} dimension="large" />
          <AppText variant="bodySmall" tone="secondary">
            {params.methodLine}
          </AppText>
        </View>
        <AppText variant="bodySmall" tone="secondary" align="center">
          {authCopy.enterPin}
        </AppText>
        <PinPad
          value={pin}
          length={PIN_LENGTH}
          onChangeValue={(enteredPin) => {
            setPin(enteredPin);
            if (enteredPin.length > 0) {
              setMessage(undefined);
            }
          }}
          error={pin.length === 0 ? message : undefined}
          isDisabled={isBusy || isLocked}
          shakeSignal={shakeSignal}
          enteredLabel={copy.appLock.pinEntered}
          deleteLabel={copy.appLock.deleteKey}
        />
        <View style={styles.actionSlot}>
          {isBusy ? (
            <ActivityIndicator
              accessibilityLabel={
                verifyPin.isPending ? authCopy.checking : authCopy.paying
              }
            />
          ) : pin.length === PIN_LENGTH ? (
            <Button
              label={isOnline ? authCopy.pay(amountText) : authCopy.needsInternet}
              disabled={!isOnline}
              onPress={pay}
            />
          ) : null}
        </View>
      </View>
    </BottomSheetPanel>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14 },
  summary: { gap: 2 },
  // Holds the height of the button so the keypad does not jump at four digits.
  actionSlot: { minHeight: 52, justifyContent: "center" },
});
