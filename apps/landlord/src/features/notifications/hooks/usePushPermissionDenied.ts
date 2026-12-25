import { useEffect, useState } from "react";
import { AppState } from "react-native";
import { usePushRegistrar } from "@gatepass/mobile-shell/native";

/**
 * Whether the phone's own settings refuse notifications for Gatepass
 * (143). Read when the screen opens and again each time the app returns to
 * the foreground, so the banner goes once the landlord has switched them
 * on in the phone's settings. `false` until the phone has answered.
 */
export function usePushPermissionDenied(): boolean {
  const pushRegistrar = usePushRegistrar();
  const [isDenied, setIsDenied] = useState(false);

  useEffect(() => {
    let isWatching = true;
    function readPermission() {
      pushRegistrar
        .readPermissionStatus()
        .then((permissionStatus) => {
          if (isWatching) {
            setIsDenied(permissionStatus === "denied");
          }
        })
        .catch(() => {
          // The phone did not say: no banner rather than a wrong one.
        });
    }
    readPermission();
    const appStateSubscription = AppState.addEventListener(
      "change",
      (appState) => {
        if (appState === "active") {
          readPermission();
        }
      },
    );
    return () => {
      isWatching = false;
      appStateSubscription.remove();
    };
  }, [pushRegistrar]);

  return isDenied;
}
