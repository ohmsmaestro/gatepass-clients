import { useApiClient } from "@gatepass/mobile-shell";
import * as ImagePicker from "expo-image-picker";
import { useCallback, useEffect, useRef, useState } from "react";
import { toAppError } from "../../../shared/api/errors";
import {
  requireLandlordProfileHeader,
  useLandlordProfileId,
} from "../../../shared/api/landlordProfile";

/** 5 MB: the platform's limit for a photo. */
const MAXIMUM_PHOTO_BYTES = 5 * 1024 * 1024;

const ACCEPTED_PHOTO_TYPES: readonly string[] = ["image/jpeg", "image/png"];

/** The square crop of the avatar; a good size well under the limit. */
const PHOTO_PICKER_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ["images"],
  allowsEditing: true,
  aspect: [1, 1],
  quality: 0.8,
};

export type ProfilePhotoFailure =
  "TOO_LARGE" | "WRONG_TYPE" | "OFFLINE" | "FAILED";

/** A photo chosen on 140 and not saved yet. */
export interface PickedProfilePhoto {
  /** On the phone, for the avatar preview. */
  localUri: string;
  contentType: string;
  sizeBytes: number;
  status: "uploading" | "ready" | "failed";
  /** Set once the bytes are stored; goes into `PATCH /auth/me`. */
  fileId: string | null;
  failure: ProfilePhotoFailure | null;
}

/** The phone refused the camera or the photo library. */
export type PhotoAccessProblem = "camera" | "library";

function contentTypeOf(asset: ImagePicker.ImagePickerAsset): string {
  if (asset.mimeType) {
    return asset.mimeType;
  }
  return /\.png$/i.test(asset.uri) ? "image/png" : "image/jpeg";
}

/**
 * The profile photo of 140 (TICKETS LND-221): take or choose a picture,
 * crop it square, check type and size on the phone, ask `POST
 * /landlord/files` (`PROFILE_PHOTO`) for an upload slot and `PUT` the
 * bytes to it. The same steps as `useFileUploads`, which only offers the
 * document picker. The file id is kept for the profile save; nothing
 * changes on the account until then.
 */
export function useProfilePhoto() {
  const apiClient = useApiClient();
  const landlordProfileId = useLandlordProfileId();
  const [pickedPhoto, setPickedPhoto] = useState<PickedProfilePhoto | null>(
    null,
  );
  const [accessProblem, setAccessProblem] = useState<PhotoAccessProblem | null>(
    null,
  );
  const isMounted = useRef(true);
  // Only the newest photo may report back: an older upload is ignored.
  const currentLocalUri = useRef<string | null>(null);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const upload = useCallback(
    async (photo: PickedProfilePhoto) => {
      const updatePhoto = (changes: Partial<PickedProfilePhoto>) => {
        if (isMounted.current && currentLocalUri.current === photo.localUri) {
          setPickedPhoto({ ...photo, ...changes });
        }
      };
      updatePhoto({ status: "uploading", failure: null });
      try {
        const { data: uploadSlot } = await apiClient.POST("/landlord/files", {
          params: { header: requireLandlordProfileHeader(landlordProfileId) },
          body: {
            purpose: "PROFILE_PHOTO",
            contentType: photo.contentType,
            sizeBytes: photo.sizeBytes,
          },
        });
        if (!uploadSlot) {
          throw new Error("The upload answer was empty.");
        }
        // The bytes go straight to storage, with only the headers the slot names.
        const localFile = await fetch(photo.localUri);
        const photoBytes = await localFile.blob();
        const storageAnswer = await fetch(uploadSlot.uploadUrl, {
          method: "PUT",
          headers: uploadSlot.headers,
          body: photoBytes,
        });
        if (!storageAnswer.ok) {
          throw new Error(`Storage answered ${storageAnswer.status}.`);
        }
        updatePhoto({ status: "ready", fileId: uploadSlot.fileId });
      } catch (thrownValue) {
        const isConnectionFailure =
          thrownValue instanceof TypeError &&
          /network/i.test(thrownValue.message);
        const error = toAppError(thrownValue);
        updatePhoto({
          status: "failed",
          failure:
            error.code === "FILE_TOO_LARGE"
              ? "TOO_LARGE"
              : error.code === "FILE_TYPE_NOT_ALLOWED"
                ? "WRONG_TYPE"
                : isConnectionFailure || error.isNetworkError
                  ? "OFFLINE"
                  : "FAILED",
        });
      }
    },
    [apiClient, landlordProfileId],
  );

  const acceptPickResult = useCallback(
    async (pickResult: ImagePicker.ImagePickerResult) => {
      const asset = pickResult.canceled ? undefined : pickResult.assets[0];
      if (asset === undefined) {
        return;
      }
      const contentType = contentTypeOf(asset);
      let sizeBytes = asset.fileSize ?? 0;
      if (sizeBytes === 0) {
        // Some pickers leave the size out; the file itself knows.
        const localFile = await fetch(asset.uri);
        sizeBytes = (await localFile.blob()).size;
      }
      const failure: ProfilePhotoFailure | null =
        !ACCEPTED_PHOTO_TYPES.includes(contentType)
          ? "WRONG_TYPE"
          : sizeBytes > MAXIMUM_PHOTO_BYTES
            ? "TOO_LARGE"
            : null;
      const photo: PickedProfilePhoto = {
        localUri: asset.uri,
        contentType,
        sizeBytes,
        status: failure === null ? "uploading" : "failed",
        fileId: null,
        failure,
      };
      currentLocalUri.current = photo.localUri;
      setPickedPhoto(photo);
      if (failure === null) {
        await upload(photo);
      }
    },
    [upload],
  );

  /** "Take photo": asks for the camera, then opens it. */
  const takePhoto = useCallback(async () => {
    setAccessProblem(null);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setAccessProblem("camera");
      return;
    }
    await acceptPickResult(
      await ImagePicker.launchCameraAsync(PHOTO_PICKER_OPTIONS),
    );
  }, [acceptPickResult]);

  /** "Choose from library": asks for the photos, then opens the library. */
  const chooseFromLibrary = useCallback(async () => {
    setAccessProblem(null);
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setAccessProblem("library");
      return;
    }
    await acceptPickResult(
      await ImagePicker.launchImageLibraryAsync(PHOTO_PICKER_OPTIONS),
    );
  }, [acceptPickResult]);

  /** Tries a failed upload again; a photo the phone refused stays refused. */
  const retryUpload = useCallback(() => {
    if (
      pickedPhoto !== null &&
      pickedPhoto.status === "failed" &&
      pickedPhoto.failure !== "TOO_LARGE" &&
      pickedPhoto.failure !== "WRONG_TYPE"
    ) {
      void upload(pickedPhoto);
    }
  }, [pickedPhoto, upload]);

  /** "Remove photo": drops the chosen picture; the saved one stays. */
  const discardPhoto = useCallback(() => {
    currentLocalUri.current = null;
    setPickedPhoto(null);
  }, []);

  return {
    pickedPhoto,
    accessProblem,
    takePhoto,
    chooseFromLibrary,
    retryUpload,
    discardPhoto,
  };
}
