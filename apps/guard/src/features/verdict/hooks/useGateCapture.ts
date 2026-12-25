import { useCallback, useState } from "react";
import type { GuardStackNavigation } from "../../../app/navigation/routes";
import {
  openCaptureSheet,
  openPlateSheet,
} from "../../../app/navigation/sheets";
import type { VerdictScreen } from "../../../domain/verifier/verifier";
import type { WatchlistEntry } from "../../../domain/watchlist/watchlist";
import type { GateVerification } from "../../../services/gate/gateService";

/**
 * The plate and the photo a guard may add on an Allow screen (75, 78).
 *
 * Saving a plate checks it against the watchlist: `STOP` replaces the
 * verdict with 82; `WARN` stays on the screen as a warning, and check-in
 * waits until the guard records "Resident says let in" (GRD-153).
 */
export function useGateCapture(
  navigation: GuardStackNavigation,
  verification: GateVerification | null,
  replaceWith: (screen: VerdictScreen, next: GateVerification) => void,
) {
  const [plate, setPlate] = useState<string | null>(null);
  const [plateWarning, setPlateWarning] = useState<WatchlistEntry | null>(null);
  const [hasResidentCleared, setHasResidentCleared] = useState(false);
  const [photoMediaId, setPhotoMediaId] = useState<string | null>(null);

  const openPlate = useCallback(async () => {
    const saved = await openPlateSheet(navigation, plate);
    if (saved === null) {
      return;
    }
    if (verification !== null && saved.watchlistEntry?.action === "STOP") {
      replaceWith("GuardInvalid", {
        ...verification,
        result: {
          ...verification.result,
          verdict: "DENY",
          reason: "WATCHLIST_STOP",
          denyReason: "WATCHLIST_STOP",
          screen: "GuardInvalid",
          watchlistEntry: saved.watchlistEntry,
        },
      });
      return;
    }
    setPlate(saved.plate);
    setPlateWarning(saved.watchlistEntry);
    setHasResidentCleared(false);
  }, [navigation, plate, verification, replaceWith]);

  const openPhoto = useCallback(async () => {
    const photo = await openCaptureSheet(navigation, "GATE_PHOTO");
    if (photo !== null) {
      setPhotoMediaId(photo.mediaId);
    }
  }, [navigation]);

  return {
    plate,
    plateWarning,
    photoMediaId,
    /** A watchlist warning the resident has not been asked about yet. */
    isWaitingForResident: plateWarning !== null && !hasResidentCleared,
    clearWarning: useCallback(() => setHasResidentCleared(true), []),
    openPlate,
    openPhoto,
  };
}
