import { OfflineWriteNotice as SharedOfflineWriteNotice } from "@gatepass/mobile-shell/native";
import { copy } from "../copy/en";

/**
 * Whether writes are off because the phone is offline (SYSTEM_DESIGN
 * section 12): a screen disables its primary button with this and shows
 * `<OfflineWriteNotice />` beside it. Nothing is queued for later.
 */
export { useWritesDisabledOffline } from "@gatepass/mobile-shell/native";

/**
 * "You’re offline. Connect to continue." above a disabled primary button;
 * nothing while the phone is online. The notice itself is shared with the
 * tenant app; this binds the landlord app's words to it.
 */
export function OfflineWriteNotice() {
  return <SharedOfflineWriteNotice message={copy.states.offlineWriteHelper} />;
}
