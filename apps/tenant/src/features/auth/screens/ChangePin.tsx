// Not designed (G-02) · Change app PIN, built from the keypad of
// 04 · Unlock (AppLock.dc.html) on the light theme (TEN-197).
import {
  AppText,
  Button,
  HeaderBar,
  PasswordField,
  PinPad,
  Screen,
  TextLink,
} from "@gatepass/mobile-ui";
import { usePreventScreenCapture } from "expo-screen-capture";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { useTenantNavigation } from "../../../app/navigation/routes";
import { copy } from "../../../copy/en";
import { generalErrorMessage, toAppError } from "../../../lib/errors";
import {
  type PinChangeProof,
  useChangePin,
  useVerifyCurrentPin,
} from "../hooks/useChangePin";

type EntryPhase = "current" | "password" | "new" | "confirm";

/**
 * Three entries: the current PIN (or the password, by "Use password
 * instead"), a new PIN, and the new PIN again. The current PIN is checked
 * by the platform before a new one is asked for; a locked PIN leaves only
 * the password path. Ends back on Password & security with the toast
 * "App PIN changed".
 */
export function ChangePin() {
  usePreventScreenCapture();
  const navigation = useTenantNavigation();
  const verifyCurrentPin = useVerifyCurrentPin();
  const changePin = useChangePin();
  const [phase, setPhase] = useState<EntryPhase>("current");
  const [proof, setProof] = useState<PinChangeProof | null>(null);
  const [isPinLocked, setPinLocked] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [pin, setPin] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [shakeSignal, setShakeSignal] = useState(0);

  const isBusy = verifyCurrentPin.isPending || changePin.isPending;

  function refuse(refusalMessage: string, nextPhase: EntryPhase) {
    setPhase(nextPhase);
    setPin("");
    setMessage(refusalMessage);
    setShakeSignal((currentSignal) => currentSignal + 1);
  }

  function startAgain(refusalMessage: string) {
    setNewPin("");
    refuse(refusalMessage, "new");
  }

  function checkCurrentPin(enteredPin: string) {
    verifyCurrentPin.mutate(enteredPin, {
      onSuccess() {
        setProof({ kind: "currentPin", currentPin: enteredPin });
        setPin("");
        setMessage(undefined);
        setPhase("new");
      },
      onError(thrownValue) {
        const error = toAppError(thrownValue);
        if (error.code === "PIN_LOCKED") {
          setPinLocked(true);
          setPin("");
          setMessage(copy.security.changePin.locked);
          setPhase("password");
          return;
        }
        refuse(
          error.code === "PIN_INVALID"
            ? copy.security.changePin.wrongPin(error.numberDetail("triesLeft"))
            : generalErrorMessage(error),
          "current",
        );
      },
    });
  }

  function saveNewPin(enteredPin: string) {
    if (proof === null) {
      return;
    }
    changePin.mutate(
      { newPin: enteredPin, proof },
      {
        onSuccess() {
          // The digits and the password are not kept once the PIN is saved.
          setProof(null);
          setNewPin("");
          setPin("");
          setPassword("");
          navigation.popTo("Security", { notice: "pinChanged" });
        },
        onError(thrownValue) {
          const error = toAppError(thrownValue);
          if (error.code === "PIN_WEAK") {
            startAgain(copy.security.changePin.weak);
            return;
          }
          if (error.code === "AUTH_INVALID_CREDENTIALS") {
            // The password given as proof was wrong: ask for it again.
            setProof(null);
            setNewPin("");
            setPin("");
            setPassword("");
            setMessage(copy.security.changePin.wrongPassword);
            setPhase("password");
            return;
          }
          if (error.code === "PIN_LOCKED" || error.code === "PIN_INVALID") {
            setProof(null);
            setNewPin("");
            setPin("");
            setPinLocked(error.code === "PIN_LOCKED");
            setMessage(
              error.code === "PIN_LOCKED"
                ? copy.security.changePin.locked
                : copy.security.changePin.wrongPin(
                    error.numberDetail("triesLeft"),
                  ),
            );
            setPhase(error.code === "PIN_LOCKED" ? "password" : "current");
            return;
          }
          startAgain(generalErrorMessage(error));
        },
      },
    );
  }

  function handleComplete(enteredPin: string) {
    if (phase === "current") {
      checkCurrentPin(enteredPin);
      return;
    }
    if (phase === "new") {
      if (proof?.kind === "currentPin" && enteredPin === proof.currentPin) {
        refuse(copy.security.changePin.sameAsOld, "new");
        return;
      }
      setNewPin(enteredPin);
      setPin("");
      setMessage(undefined);
      setPhase("confirm");
      return;
    }
    if (enteredPin !== newPin) {
      startAgain(copy.security.changePin.mismatch);
      return;
    }
    saveNewPin(enteredPin);
  }

  function continueWithPassword() {
    // The platform checks the password when the new PIN is saved.
    setProof({ kind: "password", password });
    setMessage(undefined);
    setPin("");
    setPhase("new");
  }

  const heading =
    phase === "current"
      ? copy.security.changePin.currentHeading
      : phase === "password"
        ? copy.security.changePin.passwordHeading
        : phase === "new"
          ? copy.security.changePin.newHeading
          : copy.security.changePin.confirmHeading;

  return (
    <Screen
      isScrollable={phase === "password"}
      contentStyle={phase === "password" ? undefined : styles.fixedContent}
      footer={
        phase === "password" ? (
          <Button
            label={copy.security.changePin.passwordContinue}
            disabled={password.length === 0}
            onPress={continueWithPassword}
          />
        ) : undefined
      }
    >
      <HeaderBar
        title={copy.security.changePin.title}
        backAccessibilityLabel={copy.common.back}
        onBackPress={() => navigation.goBack()}
      />
      <View style={styles.heading}>
        <AppText variant="flowHeading" align="center">
          {heading}
        </AppText>
      </View>
      {phase === "password" ? (
        <View style={styles.passwordForm}>
          <PasswordField
            label={copy.security.changePin.passwordLabel}
            purpose="current"
            value={password}
            onChangeText={(enteredPassword) => {
              setPassword(enteredPassword);
              if (!isPinLocked) {
                setMessage(undefined);
              }
            }}
            error={message}
            autoFocus
            showPasswordLabel={copy.common.showPassword}
            hidePasswordLabel={copy.common.hidePassword}
          />
          {isPinLocked ? null : (
            <TextLink
              label={copy.security.changePin.usePinInstead}
              align="center"
              onPress={() => {
                setPassword("");
                setMessage(undefined);
                setPhase("current");
              }}
            />
          )}
        </View>
      ) : (
        <View style={styles.keypad}>
          <PinPad
            value={pin}
            onChangeValue={(enteredPin) => {
              setPin(enteredPin);
              if (enteredPin.length > 0) {
                setMessage(undefined);
              }
            }}
            onComplete={handleComplete}
            error={message}
            isDisabled={isBusy}
            shakeSignal={shakeSignal}
            enteredLabel={copy.appLock.pinEntered}
            deleteLabel={copy.appLock.deleteKey}
          />
          <View style={styles.progressSlot}>
            {isBusy ? (
              <ActivityIndicator
                accessibilityLabel={
                  changePin.isPending
                    ? copy.security.changePin.saving
                    : copy.security.changePin.checking
                }
              />
            ) : phase === "current" ? (
              <TextLink
                label={copy.security.changePin.usePasswordInstead}
                align="center"
                onPress={() => {
                  setPin("");
                  setMessage(undefined);
                  setPhase("password");
                }}
              />
            ) : null}
          </View>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The same 16 pt above the header as on the scrolling screens.
  fixedContent: { paddingTop: 16 },
  heading: { paddingTop: 24, paddingBottom: 8 },
  passwordForm: { gap: 16, paddingTop: 16 },
  keypad: { flex: 1, justifyContent: "center", gap: 16 },
  progressSlot: { minHeight: 44, justifyContent: "center" },
});
