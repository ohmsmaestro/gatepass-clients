import type { WatchlistEntry } from "../../domain/watchlist/watchlist";

/**
 * What the sheets take and give back. Kept apart from `sheets.ts` so that
 * the route parameters (`routes.ts`) can name these types without importing
 * the file that imports the routes.
 */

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
