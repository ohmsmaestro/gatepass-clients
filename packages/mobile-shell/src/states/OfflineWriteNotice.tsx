import { AppText } from "@gatepass/mobile-ui";
import { useIsOnline } from "../connectivity/connectivity";

/**
 * Whether writes are off because the phone is offline: a screen disables
 * its button with this and shows `<OfflineWriteNotice />` beside it.
 * Nothing that changes the platform is queued for later.
 */
export function useWritesDisabledOffline(): boolean {
  return !useIsOnline();
}

interface OfflineWriteNoticeProps {
  /** "Needs internet", "Payments need internet", "You’re offline. Connect to continue." */
  message: string;
  align?: "left" | "center";
}

/**
 * The grey line beside a button that is disabled without a connection;
 * nothing while the phone is online. Announced when it appears.
 */
export function OfflineWriteNotice({
  message,
  align = "center",
}: OfflineWriteNoticeProps) {
  const isOnline = useIsOnline();
  if (isOnline) {
    return null;
  }
  return (
    <AppText
      variant="meta"
      tone="secondary"
      align={align}
      accessibilityLiveRegion="polite"
    >
      {message}
    </AppText>
  );
}
