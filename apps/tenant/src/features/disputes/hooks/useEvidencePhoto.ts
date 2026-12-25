import { useApiClient } from "@gatepass/mobile-shell";
import { useCallback, useRef, useState } from "react";
import { toAppError } from "../../../lib/errors";
import {
  type PhotoSource,
  type PickedPhoto,
  pickPhoto,
  uploadPhoto,
} from "../../../lib/upload";

export type EvidencePhotoProblem =
  | "permissionDenied"
  | "tooLarge"
  | "wrongType"
  | "notUsable";

interface EvidencePhotoState {
  /** The chosen photo on the phone; kept so a failed upload can be tried again. */
  pickedPhoto: PickedPhoto | null;
  /** Set once the bytes are stored; goes into the report as evidence. */
  fileId: string | null;
  status: "empty" | "uploading" | "ready" | "failed";
  /** Why nothing is attached. */
  problem: EvidencePhotoProblem | null;
}

const NO_PHOTO: EvidencePhotoState = {
  pickedPhoto: null,
  fileId: null,
  status: "empty",
  problem: null,
};

/**
 * The one photo slot of the report form (42): a photo from the camera or
 * the library (JPG or PNG, at most 5 MB), uploaded at once as `EVIDENCE`
 * (`POST /tenant/files`, then `PUT` to the slot). The file id is kept for
 * "Send report".
 */
export function useEvidencePhoto() {
  const apiClient = useApiClient();
  const [photo, setPhoto] = useState<EvidencePhotoState>(NO_PHOTO);
  /** Counts picks, so an upload that was removed or replaced is ignored when it ends. */
  const uploadSequence = useRef(0);

  const upload = useCallback(
    async (pickedPhoto: PickedPhoto) => {
      uploadSequence.current += 1;
      const thisUpload = uploadSequence.current;
      setPhoto({ pickedPhoto, fileId: null, status: "uploading", problem: null });
      try {
        const fileId = await uploadPhoto(apiClient, pickedPhoto, "EVIDENCE");
        if (uploadSequence.current === thisUpload) {
          setPhoto({ pickedPhoto, fileId, status: "ready", problem: null });
        }
      } catch (thrownValue) {
        if (uploadSequence.current !== thisUpload) {
          return;
        }
        const appError = toAppError(thrownValue);
        if (appError.code === "FILE_TOO_LARGE") {
          setPhoto({ ...NO_PHOTO, problem: "tooLarge" });
        } else if (appError.code === "FILE_TYPE_NOT_ALLOWED") {
          setPhoto({ ...NO_PHOTO, problem: "wrongType" });
        } else {
          setPhoto({ pickedPhoto, fileId: null, status: "failed", problem: null });
        }
      }
    },
    [apiClient],
  );

  const choosePhoto = useCallback(
    async (source: PhotoSource) => {
      const pickResult = await pickPhoto(source);
      if (pickResult.outcome === "cancelled") {
        return;
      }
      if (pickResult.outcome !== "picked") {
        uploadSequence.current += 1;
        setPhoto({ ...NO_PHOTO, problem: pickResult.outcome });
        return;
      }
      await upload(pickResult.photo);
    },
    [upload],
  );

  /** "Try again" on a failed upload: the same photo once more. */
  const retryUpload = useCallback(() => {
    if (photo.pickedPhoto !== null) {
      void upload(photo.pickedPhoto);
    }
  }, [photo.pickedPhoto, upload]);

  /** Takes the photo off the report; `problem` says why when the platform refused it. */
  const removePhoto = useCallback((problem?: EvidencePhotoProblem) => {
    uploadSequence.current += 1;
    setPhoto({ ...NO_PHOTO, problem: problem ?? null });
  }, []);

  return { photo, choosePhoto, retryUpload, removePhoto };
}
