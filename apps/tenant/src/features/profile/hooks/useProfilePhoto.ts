import { useApiClient } from "@gatepass/mobile-shell";
import { useCallback, useState } from "react";
import { toAppError } from "../../../lib/errors";
import {
  type PhotoSource,
  pickPhoto,
  uploadPhoto,
} from "../../../lib/upload";

export type ProfilePhotoProblem =
  | "permissionDenied"
  | "tooLarge"
  | "wrongType"
  | "uploadFailed"
  | "offline";

interface ProfilePhotoState {
  /** The chosen photo on the phone, for the preview. */
  localUri: string | null;
  /** Set once the bytes are stored; goes into `PATCH /auth/me`. */
  fileId: string | null;
  isUploading: boolean;
  problem: ProfilePhotoProblem | null;
}

const NO_PHOTO: ProfilePhotoState = {
  localUri: null,
  fileId: null,
  isUploading: false,
  problem: null,
};

/**
 * "Change photo" on Personal details (50): one square photo from the
 * camera or the library (JPG or PNG, at most 5 MB), uploaded at once as a
 * `PROFILE_PHOTO` (`POST /tenant/files`, then `PUT` to the slot). The file
 * id is kept for "Save changes"; nothing changes on the profile before
 * that.
 */
export function useProfilePhoto() {
  const apiClient = useApiClient();
  const [photo, setPhoto] = useState<ProfilePhotoState>(NO_PHOTO);

  const choosePhoto = useCallback(
    async (source: PhotoSource) => {
      setPhoto((currentPhoto) => ({ ...currentPhoto, problem: null }));
      const pickResult = await pickPhoto(source, { isSquare: true });
      if (pickResult.outcome === "cancelled") {
        return;
      }
      if (pickResult.outcome !== "picked") {
        setPhoto((currentPhoto) => ({
          ...currentPhoto,
          problem: pickResult.outcome,
        }));
        return;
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
          "PROFILE_PHOTO",
        );
        setPhoto((currentPhoto) => ({
          ...currentPhoto,
          fileId,
          isUploading: false,
        }));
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
      }
    },
    [apiClient],
  );

  /** Forgets the chosen photo: the platform refused it with the save. */
  const discardPhoto = useCallback((problem: ProfilePhotoProblem | null) => {
    setPhoto({ ...NO_PHOTO, problem });
  }, []);

  return { photo, choosePhoto, discardPhoto };
}
