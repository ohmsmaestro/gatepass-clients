// 68 · Welcome (GuardWelcome.dc.html)
import { AppText, Button, Screen } from "@gatepass/mobile-ui";
import {
  StackActions,
  useNavigation,
  useRoute,
} from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type {
  GuardRouteProp,
  GuardStackNavigation,
} from "../../../app/navigation/routes";
import { GUARD_PIN_LENGTH, isWeakGuardPin } from "../../../domain/pin/weakPin";
import { copy } from "../../../i18n/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import { useHardwareBack } from "../../../lib/useHardwareBack";
import { GuardAvatar, guardInitials } from "../../../ui/GuardAvatar";
import { PinEntry } from "../../../ui/PinEntry";
import { useSaveGuardPin } from "../hooks/useSaveGuardPin";
import { isGuardCodeRefused } from "../model/codeMessages";

type EntryPhase = "first" | "confirm";

const AVATAR_DIAMETER = 56;

/**
 * The guard creates a personal four-digit shift PIN: the first one, after a
 * `CHK-` setup code, or a new one after an `RST-` reset code. The PIN is
 * typed twice; the design draws one entry, the second is the confirm step of
 * GRD-129. There is no back button. Online only.
 */
export function GuardWelcome() {
  const navigation = useNavigation<GuardStackNavigation>();
  const { params } = useRoute<GuardRouteProp<"GuardWelcome">>();
  const savePin = useSaveGuardPin();
  const [phase, setPhase] = useState<EntryPhase>("first");
  const [firstPin, setFirstPin] = useState("");
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [shakeSignal, setShakeSignal] = useState(0);
  // A refused setup code cannot be fixed here, so back is allowed again.
  const [isCodeRefused, setIsCodeRefused] = useState(false);

  useHardwareBack(isCodeRefused ? navigation.goBack : undefined);

  function restart(restartMessage: string) {
    setPhase("first");
    setFirstPin("");
    setPin("");
    setMessage(restartMessage);
    setShakeSignal((currentSignal) => currentSignal + 1);
  }

  function handleSavePress() {
    if (phase === "first") {
      if (isWeakGuardPin(pin)) {
        restart(copy.welcome.weak);
        return;
      }
      setFirstPin(pin);
      setPin("");
      setPhase("confirm");
      return;
    }
    if (pin !== firstPin) {
      restart(copy.welcome.mismatch);
      return;
    }
    savePin.mutate(
      params.mode === "setup"
        ? { mode: "setup", setupCode: params.setupCode, pin }
        : { mode: "reset", resetCode: params.resetCode, pin },
      {
        onSuccess(saveResult) {
          // The digits are not kept once the PIN is saved.
          setFirstPin("");
          setPin("");
          if (saveResult.mode === "setup") {
            navigation.replace("GuardPinSet", { setup: saveResult.setup });
          } else if (params.mode === "reset") {
            navigation.dispatch(
              StackActions.popTo("GuardLoginPin", {
                guardId: params.guardId,
                hasNewPin: true,
              }),
            );
          }
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "PIN_WEAK") {
            restart(copy.welcome.weak);
            return;
          }
          if (isGuardCodeRefused(error)) {
            if (params.mode === "reset") {
              // The reset code is only checked now: back to the sheet.
              navigation.dispatch(
                StackActions.popTo("GuardLoginPin", {
                  guardId: params.guardId,
                  hasRejectedResetCode: true,
                }),
              );
              return;
            }
            setIsCodeRefused(true);
            restart(copy.setupCode.invalidOrExpired);
            return;
          }
          restart(generalErrorMessage(error));
        },
      },
    );
  }

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.identity}>
        <GuardAvatar
          initials={guardInitials(params.guardFirstName)}
          diameter={AVATAR_DIAMETER}
        />
        <View style={styles.identityText}>
          {params.mode === "setup" ? (
            <AppText variant="label" weight="medium" tone="secondary">
              {copy.welcome.addedBy(params.addedBy)}
            </AppText>
          ) : null}
          <AppText variant="section">
            {params.guardName ?? params.guardFirstName}
          </AppText>
        </View>
      </View>

      <View style={styles.heading}>
        <AppText variant="flowHeading">{copy.welcome.heading}</AppText>
        <AppText tone="secondary">
          {phase === "first" ? copy.welcome.body : copy.welcome.confirmBody}
        </AppText>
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
        isDisabled={savePin.isPending}
        shakeSignal={shakeSignal}
        digitsLabel={copy.common.digitsEntered}
        deleteLabel={copy.common.deleteKey}
      />
      <Button
        label={copy.welcome.saveButton}
        onPress={handleSavePress}
        disabled={pin.length < GUARD_PIN_LENGTH}
        isLoading={savePin.isPending}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: 20, paddingTop: 24, paddingBottom: 28 },
  identity: { flexDirection: "row", alignItems: "center", gap: 14 },
  identityText: { flex: 1, gap: 2 },
  heading: { gap: 10 },
  spacer: { flex: 1, minHeight: 4 },
});
