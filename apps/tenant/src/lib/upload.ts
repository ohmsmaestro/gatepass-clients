import { type GatepassApiClient, type Schema, AppError } from "@gatepass/api-client";
import * as ImagePicker from "expo-image-picker";
import { tenancyHeader } from "../data/tenancyHeader";

export type FilePurpose = Schema<"TenantCreateFileRequest">["purpose"];

/** 5 MB: the limit the design states for a photo ("That file is too big (max 5 MB)."). */
export const MAXIMUM_PHOTO_BYTES = 5 * 1024 * 1024;

const ACCEPTED_PHOTO_TYPES: ReadonlySet<string> = new Set([
  "image/jpeg",
  "image/png",
]);

/** A photo chosen on the phone, not uploaded yet. */
export interface PickedPhoto {
  localUri: string;
  contentType: string;
  sizeBytes: number;
}

export type PhotoSource = "camera" | "library";

export type PickPhotoResult =
  | { outcome: "picked"; photo: PickedPhoto }
  | { outcome: "cancelled" }
  /** The OS permission was refused. */
  | { outcome: "permissionDenied" }
  | { outcome: "tooLarge" }
  | { outcome: "wrongType" };

/**
 * Opens the camera or the photo library for one photo (JPG or PNG, at most
 * 5 MB). The OS permission is asked here, when the user taps the control.
 * `isSquare` offers the system's square crop (profile photo).
 */
export async function pickPhoto(
  source: PhotoSource,
  options?: { isSquare?: boolean },
): Promise<PickPhotoResult> {
  const permission =
    source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return { outcome: "permissionDenied" };
  }
  const pickerOptions: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    allowsEditing: options?.isSquare === true,
    aspect: options?.isSquare === true ? [1, 1] : undefined,
    quality: 0.8,
  };
  const pickResult =
    source === "camera"
      ? await ImagePicker.launchCameraAsync(pickerOptions)
      : await ImagePicker.launchImageLibraryAsync(pickerOptions);
  const asset = pickResult.canceled ? undefined : pickResult.assets[0];
  if (asset === undefined) {
    return { outcome: "cancelled" };
  }
  const contentType = asset.mimeType ?? "image/jpeg";
  if (!ACCEPTED_PHOTO_TYPES.has(contentType)) {
    return { outcome: "wrongType" };
  }
  const sizeBytes = asset.fileSize ?? 0;
  if (sizeBytes > MAXIMUM_PHOTO_BYTES) {
    return { outcome: "tooLarge" };
  }
  return {
    outcome: "picked",
    photo: { localUri: asset.uri, contentType, sizeBytes },
  };
}

/**
 * Uploads a picked photo: `POST /tenant/files` for an upload slot, then
 * `PUT` the bytes to it with the headers the slot names. Resolves the
 * `fileId` the form's request refers to. Throws `AppError`
 * (`FILE_TOO_LARGE`, `FILE_TYPE_NOT_ALLOWED`, `NETWORK_ERROR`).
 */
export async function uploadPhoto(
  apiClient: GatepassApiClient,
  photo: PickedPhoto,
  purpose: FilePurpose,
): Promise<string> {
  const localFile = await fetch(photo.localUri);
  const fileBytes = await localFile.blob();
  const { data: uploadSlot } = await apiClient.POST("/tenant/files", {
    params: { header: tenancyHeader() },
    body: {
      purpose,
      contentType: photo.contentType,
      sizeBytes: photo.sizeBytes > 0 ? photo.sizeBytes : fileBytes.size,
    },
  });
  if (!uploadSlot) {
    throw new Error("The upload slot answer was empty.");
  }
  let storageAnswer: Response;
  try {
    storageAnswer = await fetch(uploadSlot.uploadUrl, {
      method: "PUT",
      headers: uploadSlot.headers,
      body: fileBytes,
    });
  } catch (thrownValue) {
    throw new AppError({
      code: "NETWORK_ERROR",
      message: "",
      cause: thrownValue,
    });
  }
  if (!storageAnswer.ok) {
    throw new AppError({
      code: "UNEXPECTED_ERROR",
      message: "",
      status: storageAnswer.status,
    });
  }
  return uploadSlot.fileId;
}
