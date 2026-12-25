import { useEffect } from "react";
import { useMoneyStateStore } from "../state/moneyState";
import { useSavedMoneyRecordsStore } from "../state/savedMoneyRecords";
import { useRealtimeConnection } from "../data/realtime";
import { useAccountRefreshOnForeground } from "./homeAccess";

/**
 * Everything the signed-in app keeps running behind its screens, mounted
 * once by `AppStack`:
 *
 * - the live connection (TEN-114): STOMP over WebSocket, opened after
 *   unlock, closed 30 seconds after the app goes to the background, with
 *   each message applied to the query cache (data/realtimeActions.ts);
 * - the watch on the user's place in the home (TEN-107): `me` is read
 *   again on every return to the foreground. What happens when the active
 *   home is gone is in app/homeAccess.ts, mounted for the whole app.
 */
export function useSignedInFoundation(): void {
  useRealtimeConnection();
  useAccountRefreshOnForeground();
  useEffect(() => {
    // The payment under way, and the receipts and tokens kept for offline.
    void useMoneyStateStore.getState().hydrate();
    void useSavedMoneyRecordsStore.getState().hydrate();
  }, []);
}
