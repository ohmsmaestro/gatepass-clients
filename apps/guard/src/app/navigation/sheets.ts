import { createSheetKey, waitForSheet } from "../../lib/sheetResults";
import type { GuardStackNavigation } from "./routes";
import type {
  CapturePhotoKind,
  CapturedPhoto,
  ConfirmQuestion,
  SavedPlate,
} from "./sheetTypes";

export type {
  CapturePhotoKind,
  CapturedPhoto,
  ConfirmQuestion,
  SavedPlate,
} from "./sheetTypes";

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
