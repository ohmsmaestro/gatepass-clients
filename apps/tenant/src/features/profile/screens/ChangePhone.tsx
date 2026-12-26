// 55 · Change phone number (ChangePhone.dc.html)
import { formatPhone, normalizeNigerianPhone } from "@gatepass/core";
import { useSessionStore } from "@gatepass/mobile-shell";
import {
  AppText,
  Banner,
  Button,
  HeaderBar,
  PhoneField,
  Screen,
  TextField,
} from "@gatepass/mobile-ui";
import { useEffect, useState } from "react";
import { BackHandler, StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { useIsOnline } from "../../../lib/connectivity";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { isStepUpCancelled } from "../../../lib/stepUp";
import { CodeEntry } from "../../auth/shared";
import { usePhoneChange } from "../hooks/useSecurityPhoneChange";

/**
 * Two steps in one screen. Step 1: the new number, then the app PIN, then
 * a code is sent to the new number. Step 2: the six boxes; verifying
 * replaces the number the account signs in with. Back on step 2 returns
 * to step 1.
 */
export function ChangePhone() {
  const navigation = useTenantNavigation();
  const isOnline = useIsOnline();
  const currentPhone = useSessionStore((session) => session.user?.phone ?? "");
  const [enteredPhone, setEnteredPhone] = useState("");
  const [hasLeftField, setLeftField] = useState(false);
  const [startMessage, setStartMessage] = useState<
    { text: string; isFieldError: boolean } | undefined
  >(undefined);

  const phoneChange = usePhoneChange((newPhone) =>
    navigation.replace("PhoneChanged", { newPhone }),
  );
  const { pendingPhone, backToNumber, otp } = phoneChange;
  const isCodeStep = pendingPhone !== null;

  const newPhone = normalizeNigerianPhone(enteredPhone);
  const isSameNumber = newPhone !== null && newPhone === currentPhone;
  const canSend = newPhone !== null && !isSameNumber && isOnline;

  // Too many wrong codes ends the challenge: back to step 1 for a new one.
  const hasTooManyAttempts = otp.error?.code === "OTP_ATTEMPTS_EXCEEDED";
  useEffect(() => {
    if (hasTooManyAttempts) {
      backToNumber();
      setStartMessage({
        text: copy.security.changePhone.tooManyCodes,
        isFieldError: false,
      });
    }
    // `backToNumber` is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasTooManyAttempts]);

  // Android back on step 2 returns to step 1, like the header arrow.
  useEffect(() => {
    if (!isCodeStep) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        backToNumber();
        return true;
      },
    );
    return () => subscription.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isCodeStep]);

  function sendCode() {
    if (newPhone === null) {
      return;
    }
    setStartMessage(undefined);
    phoneChange.start(newPhone, {
      onError(thrownValue) {
        if (isStepUpCancelled(thrownValue)) {
          return;
        }
        const appError = toAppError(thrownValue);
        setStartMessage(
          appError.code === "PHONE_IN_USE"
            ? {
                text: copy.security.changePhone.phoneInUse,
                isFieldError: true,
              }
            : { text: generalErrorMessage(appError), isFieldError: false },
        );
      },
    });
  }

  const fieldError = startMessage?.isFieldError
    ? startMessage.text
    : isSameNumber
      ? copy.security.changePhone.sameNumber
      : hasLeftField && enteredPhone.length > 0 && newPhone === null
        ? copy.common.phoneInvalid
        : undefined;

  return (
    <Screen
      footer={
        isCodeStep ? (
          <Button
            label={copy.security.changePhone.verify}
            disabled={!otp.isCodeComplete || !isOnline}
            isLoading={otp.isVerifying}
            onPress={() => otp.verify(otp.code)}
          />
        ) : (
          <Button
            label={copy.security.changePhone.sendCode}
            disabled={!canSend}
            isLoading={phoneChange.isStarting}
            onPress={sendCode}
          />
        )
      }
    >
      <HeaderBar
        title={copy.security.changePhone.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={isCodeStep ? backToNumber : () => navigation.goBack()}
      />
      {isCodeStep ? (
        <View style={styles.body}>
          <AppText tone="secondary">
            {copy.security.changePhone.codeIntroBefore}
            <AppText weight="bold">{formatPhone(pendingPhone)}</AppText>
            {copy.security.changePhone.codeIntroAfter}
          </AppText>
          <CodeEntry otp={otp} />
        </View>
      ) : (
        <View style={styles.body}>
          <AppText tone="secondary">{copy.security.changePhone.intro}</AppText>
          <TextField
            label={copy.security.changePhone.currentNumber}
            value={formatPhone(currentPhone)}
            editable={false}
          />
          <PhoneField
            label={copy.security.changePhone.newNumber}
            value={enteredPhone}
            onChangeValue={(nationalNumber) => {
              setEnteredPhone(nationalNumber);
              setStartMessage(undefined);
            }}
            onBlur={() => setLeftField(true)}
            editable={!phoneChange.isStarting}
            error={fieldError}
          />
          {startMessage && !startMessage.isFieldError ? (
            <Banner tone="deny" announce="alert" message={startMessage.text} />
          ) : !isOnline ? (
            <AppText variant="meta" tone="secondary">
              {copy.common.needsInternet}
            </AppText>
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingBottom: 16 },
});
