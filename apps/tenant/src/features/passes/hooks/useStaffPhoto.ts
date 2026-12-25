import { useApiClient } from "@gatepass/mobile-shell";
import { useCallback, useState } from "react";
import { toAppError } from "../../../lib/errors";
import {
  type PhotoSource,
  pickPhoto,
  uploadPhoto,
} from "../../../lib/upload";

export type StaffPhotoProblem =
  | "permissionDenied"
  | "tooLarge"
  | "wrongType"
  | "uploadFailed"
  | "offline";

interface StaffPhotoState {
  /** The chosen photo on the phone, for the preview. */
  localUri: string | null;
  /** Set once the bytes are stored; goes into the pass as `schedule.photoFileId`. */
  fileId: string | null;
  isUploading: boolean;
  problem: StaffPhotoProblem | null;
}

const NO_PHOTO: StaffPhotoState = {
  localUri: null,
  fileId: null,
  isUploading: false,
  problem: null,
};

/**
 * The photo of a staff member on the staff pass (24): one square photo
 * from the camera or the library (JPG or PNG, at most 5 MB), uploaded at
 * once as a `STAFF_PHOTO` (`POST /tenant/files`, then `PUT` to the slot).
 * `choosePhoto` resolves the file id, or `null` when nothing was stored.
 */
export function useStaffPhoto() {
  const apiClient = useApiClient();
  const [photo, setPhoto] = useState<StaffPhotoState>(NO_PHOTO);

  const choosePhoto = useCallback(
    async (source: PhotoSource): Promise<string | null> => {
      setPhoto((currentPhoto) => ({ ...currentPhoto, problem: null }));
      const pickResult = await pickPhoto(source, { isSquare: true });
      if (pickResult.outcome === "cancelled") {
        return null;
      }
      if (pickResult.outcome !== "picked") {
        setPhoto((currentPhoto) => ({
          ...currentPhoto,
          problem: pickResult.outcome,
        }));
        return null;
      }
      setPhoto({
        localUri: pickResult.photo.localUri,
        fileId: null,
        isUploading: true,
        problem: null,
      });
      try {
        const fileId = await uploadPhoto(
          apiClient,
          pickResult.photo,
          "STAFF_PHOTO",
        );
        setPhoto((currentPhoto) => ({
          ...currentPhoto,
          fileId,
          isUploading: false,
        }));
        return fileId;
      } catch (thrownValue) {
        const appError = toAppError(thrownValue);
        setPhoto({
          ...NO_PHOTO,
          problem:
            appError.code === "FILE_TOO_LARGE"
              ? "tooLarge"
              : appError.code === "FILE_TYPE_NOT_ALLOWED"
                ? "wrongType"
                : appError.isNetworkError
                  ? "offline"
                  : "uploadFailed",
        });
        return null;
      }
    },
    [apiClient],
  );

  /** Forgets the chosen photo: it was removed, saved, or the platform refused it. */
  const clearPhoto = useCallback((problem?: StaffPhotoProblem) => {
    setPhoto({ ...NO_PHOTO, problem: problem ?? null });
  }, []);

  return { photo, choosePhoto, clearPhoto };
}
