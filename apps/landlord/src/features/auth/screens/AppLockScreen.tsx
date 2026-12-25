// Not designed · App lock, the pattern of the tenant app's 04 · Unlock
// (AppLock.dc.html), as an overlay above the navigator (SYSTEM_DESIGN 3).
import { APP_PIN_LENGTH, formatTime } from "@gatepass/core";
import {
  useAppLockStore,
  useDevicePreferencesStore,
  useSessionStore,
} from "@gatepass/mobile-shell";
import { unlockWithPassword } from "@gatepass/mobile-shell/native";
import {
  AppText,
  Avatar,
  Banner,
  Button,
  PinPad,
  Screen,
  TextLink,
  initialsOf,
} from "@gatepass/mobile-ui";
import { usePreventScreenCapture } from "expo-screen-capture";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { generalErrorMessage } from "../../../shared/api/errors";
import { copy } from "../../../shared/copy/en";
import { SignInForm } from "../components/SignInForm";
import { useAppUnlock } from "../hooks/useAppUnlock";
import { useSignOut } from "../hooks/useSignOut";

type LockMode = "pin" | "password";

/**
 * The lock screen. Drawn by `AppLockGate` as an overlay above the navigator,
 * so it is not a route and the screen underneath is kept.
 */
export function AppLockScreen() {
  // Covers the PIN pad and the password view (SYSTEM_DESIGN section 13).
  usePreventScreenCapture("app-lock");
  const [mode, setMode] = useState<LockMode>("pin");
  return mode === "pin" ? (
    <PinUnlock onUsePasswordPress={() => setMode("password")} />
  ) : (
    <PasswordUnlock onBackToPinPress={() => setMode("pin")} />
  );
}

interface PinUnlockProps {
  onUsePasswordPress: () => void;
}

function PinUnlock({ onUsePasswordPress }: PinUnlockProps) {
  const user = useSessionStore((session) => session.user);
  const lockStatus = useAppLockStore((lockState) => lockState.status);
  const lockedOutUntil = useAppLockStore(
    (lockState) => lockState.lockedOutUntil,
  );
  const unlock = useAppUnlock();
  const signOut = useSignOut();
  const [pin, setPin] = useState("");
  const [message, setMessage] = useState<string | undefined>(undefined);
  const [shakeSignal, setShakeSignal] = useState(0);

  const isLockedOut = lockStatus === "lockedOut";
  const lockedOutMessage = isLockedOut
    ? lockedOutUntil === null
      ? copy.appLock.lockedNoTime
      : copy.appLock.lockedUntil(formatTime(lockedOutUntil))
    : undefined;

  function rejectPin(rejectionMessage: string) {
    setPin("");
    setMessage(rejectionMessage);
    setShakeSignal((currentSignal) => currentSignal + 1);
  }

  function handleUnlockPress() {
    const enteredPin = pin;
    unlock.mutate(enteredPin, {
      onSuccess(result) {
        if (result.outcome === "accepted") {
          // The overlay unmounts with the lock state; nothing else to do.
          setPin("");
          return;
        }
        if (result.outcome === "rejected") {
          rejectPin(copy.appLock.wrongPin(result.triesLeft));
        } else if (result.outcome === "lockedOut") {
          setPin("");
          setMessage(undefined);
        } else if (result.outcome === "unavailable") {
          rejectPin(copy.appLock.needsInternet);
        } else {
          rejectPin(generalErrorMessage(result.error));
        }
      },
      onError() {
        rejectPin(copy.common.somethingWentWrong);
      },
    });
  }

  return (
    <Screen scheme="brand" margin="flow" isScrollable={false}>
      <View style={styles.identity}>
        {user ? (
          <Avatar
            tone="lime"
            dimension="large"
            initials={initialsOf(`${user.firstName} ${user.lastName}`)}
          />
        ) : null}
        <AppText variant="heading" align="center">
          {user
            ? copy.appLock.welcomeBack(user.firstName)
            : copy.appLock.welcomeBackNoName}
        </AppText>
        <AppText tone="secondary" align="center">
          {copy.appLock.prompt}
        </AppText>
      </View>
      <View style={styles.keypad}>
        {lockedOutMessage ? (
          <Banner tone="deny" announce="alert" message={lockedOutMessage} />
        ) : null}
        <PinPad
          value={pin}
          onChangeValue={(enteredPin) => {
            setPin(enteredPin);
            if (enteredPin.length > 0) {
              setMessage(undefined);
            }
          }}
          error={isLockedOut ? undefined : message}
          isDisabled={isLockedOut || unlock.isPending}
          shakeSignal={shakeSignal}
          enteredLabel={copy.createPin.pinEntered}
          deleteLabel={copy.createPin.deleteKey}
        />
        {/* The button keeps its space so the keypad does not jump. */}
        <View style={styles.unlockSlot}>
          {pin.length === APP_PIN_LENGTH && !isLockedOut ? (
            <Button
              label={copy.appLock.unlock}
              isLoading={unlock.isPending}
              onPress={handleUnlockPress}
            />
          ) : null}
        </View>
      </View>
      <View style={styles.links}>
        <TextLink
          label={copy.appLock.usePassword}
          disabled={signOut.isPending}
          onPress={onUsePasswordPress}
        />
        <TextLink
          label={copy.appLock.notYouSignOut}
          disabled={signOut.isPending}
          onPress={() => signOut.mutate({ forgetAccount: true })}
        />
      </View>
    </Screen>
  );
}

interface PasswordUnlockProps {
  onBackToPinPress: () => void;
}

/** "Use password": the sign-in form for the remembered number, in unlock mode. */
function PasswordUnlock({ onBackToPinPress }: PasswordUnlockProps) {
  const rememberedPhone = useDevicePreferencesStore(
    (preferences) => preferences.rememberedPhone,
  );
  const accountPhone = useSessionStore((session) => session.user?.phone);
  const [needsFullSignIn, setNeedsFullSignIn] = useState(false);

  return (
    <Screen margin="flow">
      <View style={styles.passwordContent}>
        <AppText variant="flowHeading">{copy.s100.unlockHeading}</AppText>
        <SignInForm
          mode="unlock"
          rememberedPhone={accountPhone ?? rememberedPhone}
          notice={
            needsFullSignIn ? (
              <Banner tone="check" message={copy.s100.unlockNeedsFullSignIn} />
            ) : null
          }
          onSignedIn={unlockWithPassword}
          onNewDevice={() => setNeedsFullSignIn(true)}
        />
      </View>
      <TextLink label={copy.s100.unlockBack} onPress={onBackToPinPress} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  identity: { alignItems: "center", gap: 8, paddingTop: 24 },
  keypad: { flex: 1, justifyContent: "center", gap: 16 },
  unlockSlot: { minHeight: 52 },
  links: { flexDirection: "row", justifyContent: "space-around" },
  passwordContent: { flex: 1, gap: 20, paddingTop: 24 },
});
