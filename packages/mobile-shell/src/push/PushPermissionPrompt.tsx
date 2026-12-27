import { ConfirmSheet } from "@gatepass/mobile-ui";
import { useCallback, useEffect, useState } from "react";
import { useSessionStore } from "../session/session-store";
import { secureStorage } from "../storage/secure-storage";
import { usePushRegistrar } from "./expo-push-registrar";
import type { PushPermissionStatus } from "./push-registration";

/**
 * Asks the OS for notification permission and, when it is granted,
 * registers the device token with the platform
 * (`PUT /auth/devices/current/push-token`). Used by the tenant app's
 * "Allow notifications" screen (12) and by `PushPermissionPrompt`. A
 * failed prompt resolves `undetermined`; it never throws.
 */
export function usePushPermissionRequest(): {
  isAsking: boolean;
  requestPushPermission: () => Promise<PushPermissionStatus>;
} {
  const pushRegistrar = usePushRegistrar();
  const [isAsking, setIsAsking] = useState(false);

  const requestPushPermission = useCallback(async () => {
    setIsAsking(true);
    try {
      const permissionStatus = await pushRegistrar.requestPermission();
      if (permissionStatus === "granted") {
        // Registered in the background; a failure is retried on next launch.
        void pushRegistrar.register();
      }
      return permissionStatus;
    } catch {
      return "undetermined" as const;
    } finally {
      setIsAsking(false);
    }
  }, [pushRegistrar]);

  return { isAsking, requestPushPermission };
}

interface PushPermissionPromptProps {
  /** "Turn on notifications?" */
  title: string;
  body: string;
  /** "Turn on notifications". */
  allowLabel: string;
  /** "Not now". */
  laterLabel: string;
}

/**
 * The pre-prompt before the OS asks for notification permission: a sheet
 * shown once per install after sign-in, while the permission is still
 * undetermined. The allow button opens the OS prompt and registers the
 * device token; "Not now" keeps the OS prompt for later.
 */
export function PushPermissionPrompt({
  title,
  body,
  allowLabel,
  laterLabel,
}: PushPermissionPromptProps) {
  const status = useSessionStore((session) => session.status);
  const pushRegistrar = usePushRegistrar();
  const { isAsking, requestPushPermission } = usePushPermissionRequest();
  const [isOpen, setIsOpen] = useState(false);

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
          secureStorage.read("pushPrePromptAnswered"),
        ]);
        // Android 13 and later answer `denied` for a permission that was
        // never asked for: the OS can still prompt, so the sheet shows.
        const canStillAsk =
          permissionStatus === "undetermined" ||
          (permissionStatus === "denied" &&
            wasAnswered === null &&
            (await pushRegistrar.canRequestPermission()));
        if (isCurrent && canStillAsk && wasAnswered === null) {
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
    void secureStorage
      .write("pushPrePromptAnswered", "yes")
      .catch(() => undefined);
  }

  return (
    <ConfirmSheet
      isOpen={isOpen}
      onClose={() => {
        rememberAnswer();
        setIsOpen(false);
      }}
      title={title}
      body={body}
      confirmLabel={allowLabel}
      cancelLabel={laterLabel}
      isConfirming={isAsking}
      onConfirm={() => {
        rememberAnswer();
        void requestPushPermission().finally(() => setIsOpen(false));
      }}
    />
  );
}
