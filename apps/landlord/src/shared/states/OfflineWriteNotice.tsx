import { AppText } from "@gatepass/mobile-ui";
import { useIsOnline } from "../connectivity/connectivity";
import { copy } from "../copy/en";

/**
 * Whether writes are off because the phone is offline (SYSTEM_DESIGN
 * section 12): a screen disables its primary button with this and shows
 * `<OfflineWriteNotice />` beside it. Nothing is queued for later.
 */
export function useWritesDisabledOffline(): boolean {
  return !useIsOnline();
}

/**
 * "You’re offline. Connect to continue." above a disabled primary button;
 * nothing while the phone is online.
 */
export function OfflineWriteNotice() {
  const isOnline = useIsOnline();
  if (isOnline) {
    return null;
  }
  return (
    <AppText
      variant="meta"
      tone="secondary"
      align="center"
      accessibilityLiveRegion="polite"
    >
      {copy.states.offlineWriteHelper}
    </AppText>
  );
}
