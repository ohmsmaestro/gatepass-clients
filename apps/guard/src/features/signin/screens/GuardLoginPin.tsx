// 71 · Enter PIN (GuardLoginPin.dc.html)
import { AppText, Button, Screen, StatusPill } from "@gatepass/mobile-ui";
import { formatTimeRange } from "@gatepass/core";
import { guardDarkSizes } from "@gatepass/tokens";
import { useNavigation, useRoute } from "@react-navigation/native";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { goToSignIn } from "../../../app/navigation/transitions";
import { GUARD_PIN_LENGTH } from "../../../domain/pin/weakPin";
import { copy } from "../../../i18n/en";
import { generalErrorMessage } from "../../../lib/errors";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { useDeviceStore } from "../../../state/deviceStore";
import { useLockoutStore } from "../../../state/lockoutStore";
import { GuardAvatar, guardInitials } from "../../../ui/GuardAvatar";
import { PinEntry } from "../../../ui/PinEntry";
import { ScreenHeader } from "../../../ui/ScreenHeader";
import { useGuardPickerRow } from "../hooks/useGuardPicker";
import { useSignInGuard } from "../hooks/useSignInGuard";

const AVATAR_DIAMETER = 72;

/**
 * The chosen guard types the four-digit shift PIN. The platform's answer
 * wins when the phone is online; with no signal the PIN is checked on the
 * phone. A wrong PIN shakes and clears the dots; the third one locks the
 * phone (72). "Forgot PIN" opens the reset-code sheet, never the lock.
 */
export function GuardLoginPin() {
  const navigation = useNavigation<GuardStackNavigation>();
  const { params } = useRoute<GuardRouteProp<"GuardLoginPin">>();
  const { guardId } = params;
  const gate = useDeviceStore((device) => device.gate);
  const triesLeft = useLockoutStore((lockout) => lockout.triesLeft);
  const guardRow = useGuardPickerRow(guardId);
  const signIn = useSignInGuard();
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [shakeSignal, setShakeSignal] = useState(0);

  const guardFirstName = guardRow?.firstName ?? "";

  // The platform refused the reset code typed in the sheet: open it again.
  useEffect(() => {
    if (params.hasRejectedResetCode) {
      navigation.setParams({ hasRejectedResetCode: undefined });
      navigation.navigate("GuardPinReset", { guardId, hasRejectedCode: true });
    }
  }, [params.hasRejectedResetCode, guardId, navigation]);

  function leaveToPicker() {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      goToSignIn(navigation);
    }
  }
  useHardwareBack(leaveToPicker);

  function showWrongEntry(entryMessage: string) {
    setPin("");
    setMessage(entryMessage);
    setShakeSignal((currentSignal) => currentSignal + 1);
  }

  function handleStartPress() {
    signIn.mutate(
      { guardId, pin },
      {
        onSuccess(outcome) {
          switch (outcome.kind) {
            case "signedIn":
              setPin("");
              setMessage(undefined);
              navigation.setParams({ hasNewPin: undefined });
              navigation.navigate("GuardShiftStart");
              return;
            case "wrongPin":
              showWrongEntry(copy.loginPin.wrongPin);
              return;
            case "locked":
              setPin("");
              navigation.reset({ index: 0, routes: [{ name: "GuardLocked" }] });
              return;
            case "resetRequired":
              setPin("");
              navigation.navigate("GuardPinReset", { guardId });
              return;
            case "cannotVerifyOffline":
              showWrongEntry(copy.loginPin.cannotVerifyOffline);
              return;
            case "failed":
              showWrongEntry(generalErrorMessage(outcome.error));
              return;
          }
        },
        onError() {
          showWrongEntry(copy.common.somethingWentWrong);
        },
      },
    );
  }

  const shift = guardRow?.shift ?? null;
  const subLine =
    shift && guardRow?.kind !== "signedOut"
      ? copy.loginPin.subLine(
          shift.templateName,
          formatTimeRange(shift.startsAt, shift.endsAt),
        )
      : copy.loginPin.subLineUnrostered;

  return (
    <Screen contentStyle={styles.content}>
      <ScreenHeader
        backLabel={copy.common.back}
        onBackPress={leaveToPicker}
        trailing={gate ? <StatusPill tone="allow" label={gate.name} /> : null}
      />
      <View style={styles.identity}>
        <GuardAvatar
          initials={guardInitials(guardFirstName)}
          diameter={AVATAR_DIAMETER}
        />
        <AppText variant="flowHeading" align="center">
          {copy.loginPin.greeting(guardFirstName)}
        </AppText>
        <AppText tone="secondary" align="center">
          {subLine}
        </AppText>
        {params.hasNewPin && !message ? (
          <AppText
            variant="label"
            weight="semiBold"
            tone="accent"
            align="center"
          >
            {copy.loginPin.pinChanged}
          </AppText>
        ) : null}
      </View>

      <View style={styles.spacer} />
      <PinEntry
        value={pin}
        onChangeValue={(enteredPin) => {
          setPin(enteredPin);
          if (enteredPin.length > 0) {
            setMessage(undefined);
          }
        }}
        errorMessage={message}
        isDisabled={signIn.isPending}
        shakeSignal={shakeSignal}
        digitsLabel={copy.common.digitsEntered}
        deleteLabel={copy.common.deleteKey}
      />
      <Button
        label={copy.loginPin.startShift}
        onPress={handleStartPress}
        disabled={pin.length < GUARD_PIN_LENGTH}
        isLoading={signIn.isPending}
      />
      <View style={styles.footer}>
        <Pressable
          accessibilityRole="link"
          onPress={leaveToPicker}
          style={styles.footerLink}
        >
          <AppText variant="bodySmall" weight="semiBold" tone="secondary">
            {copy.loginPin.notYou(guardFirstName)}
          </AppText>
        </Pressable>
        <Pressable
          accessibilityRole="link"
          onPress={() => navigation.navigate("GuardPinReset", { guardId })}
          style={[styles.footerLink, styles.footerLinkEnd]}
        >
          <AppText variant="bodySmall" weight="semiBold" tone="secondary">
            {copy.loginPin.forgotPin(triesLeft)}
          </AppText>
        </Pressable>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 16, paddingBottom: 20 },
  identity: { alignItems: "center", gap: 10, marginTop: 12 },
  spacer: { flex: 1, minHeight: 4 },
  footer: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  footerLink: {
    minHeight: guardDarkSizes.minimumHit,
    justifyContent: "center",
  },
  footerLinkEnd: { alignItems: "flex-end" },
});
