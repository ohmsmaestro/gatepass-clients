import type { WatchlistEntry } from "../../domain/watchlist/watchlist";
import { createSheetKey, waitForSheet } from "../../lib/sheetResults";
import type { GuardStackNavigation } from "./routes";

/** What a photo is of; decides the upload purpose and the sheet's title. */
export type CapturePhotoKind =
  "GATE_PHOTO" | "ID_PHOTO" | "PLATE_PHOTO" | "INCIDENT_PHOTO";

/** A photo the capture sheet saved in the upload queue. */
export interface CapturedPhoto {
  mediaId: string;
  capturedAtMilliseconds: number;
  /** `file://…`, for the thumbnail. */
  uri: string;
}

/** What the plate sheet saved: `plate` is `null` when the field was cleared. */
export interface SavedPlate {
  plate: string | null;
  /** The strongest watchlist entry the plate matches, if any (section 8.3). */
  watchlistEntry: WatchlistEntry | null;
  photoMediaId: string | null;
}

export interface ConfirmQuestion {
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  isDestructive?: boolean;
}

/** Opens the camera sheet. Resolves the photo, or `null` when it was closed. */
export function openCaptureSheet(
  navigation: GuardStackNavigation,
  kind: CapturePhotoKind,
): Promise<CapturedPhoto | null> {
  const sheetKey = createSheetKey();
  navigation.navigate("CaptureSheet", { kind, sheetKey });
  return waitForSheet<CapturedPhoto>(sheetKey);
}

/** Opens the plate sheet. Resolves `null` when it was closed without saving. */
export function openPlateSheet(
  navigation: GuardStackNavigation,
  plate: string | null,
): Promise<SavedPlate | null> {
  const sheetKey = createSheetKey();
  navigation.navigate("PlateSheet", { plate, sheetKey });
  return waitForSheet<SavedPlate>(sheetKey);
}

/** Asks a yes-or-no question. Resolves `true` only for the confirming answer. */
export async function askToConfirm(
  navigation: GuardStackNavigation,
  question: ConfirmQuestion,
): Promise<boolean> {
  const sheetKey = createSheetKey();
  navigation.navigate("ConfirmDialog", { ...question, sheetKey });
  return (await waitForSheet<boolean>(sheetKey)) === true;
}
