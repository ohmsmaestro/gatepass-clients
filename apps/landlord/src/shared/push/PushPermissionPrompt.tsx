import { useSessionStore } from "@gatepass/mobile-shell";
import { ConfirmSheet } from "@gatepass/mobile-ui";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import { copy } from "../copy/en";
import { usePushRegistrar } from "./push";

/** Device key: the pre-prompt was answered once on this install. */
const PRE_PROMPT_ANSWERED_KEY = "gatepass.landlord.pushPrePromptAnswered";

/**
 * The pre-prompt before the OS asks for notification permission (TICKETS
 * LND-112): shown once after sign-in while the permission is undetermined.
 * "Turn on notifications" opens the OS prompt and registers the device
 * token (`PUT /auth/devices/current/push-token`); "Not now" keeps the OS
 * prompt for later (143 offers "Open settings"). Not designed.
 */
export function PushPermissionPrompt() {
  const status = useSessionStore((session) => session.status);
  const pushRegistrar = usePushRegistrar();
  const [isOpen, setIsOpen] = useState(false);
  const [isAsking, setIsAsking] = useState(false);

  useEffect(() => {
    if (status !== "signedIn") {
      setIsOpen(false);
      return undefined;
    }
    let isCurrent = true;
    void (async () => {
      try {
        const [permissionStatus, wasAnswered] = await Promise.all([
          pushRegistrar.readPermissionStatus(),
          SecureStore.getItemAsync(PRE_PROMPT_ANSWERED_KEY),
        ]);
        if (
          isCurrent &&
          permissionStatus === "undetermined" &&
          wasAnswered === null
        ) {
          setIsOpen(true);
        }
      } catch {
        // Without an answer the prompt is simply not shown.
      }
    })();
    return () => {
      isCurrent = false;
    };
  }, [status, pushRegistrar]);

  function rememberAnswer() {
    void SecureStore.setItemAsync(PRE_PROMPT_ANSWERED_KEY, "yes").catch(
      () => undefined,
    );
  }

  function close() {
    rememberAnswer();
    setIsOpen(false);
  }

  function allow() {
    setIsAsking(true);
    rememberAnswer();
    void pushRegistrar
      .requestPermission()
      .then((permissionStatus) =>
        permissionStatus === "granted" ? pushRegistrar.register() : undefined,
      )
      .catch(() => undefined)
      .finally(() => {
        setIsAsking(false);
        setIsOpen(false);
      });
  }

  return (
    <ConfirmSheet
      isOpen={isOpen}
      onClose={close}
      title={copy.push.prePromptTitle}
      body={copy.push.prePromptBody}
      confirmLabel={copy.push.prePromptAllow}
      cancelLabel={copy.common.notNow}
      isConfirming={isAsking}
      onConfirm={allow}
    />
  );
}
